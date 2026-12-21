/*! hola-ui v1.0.0 · kit compartido de hola.cloud · generado por build.sh desde src/: no editar */
/* hola-ui · <hola-shell> and the HolaUI helpers (vanilla JS, no dependencies).
 *
 * Public API (see README.md):
 *   <hola-shell service="lambdas" [layout="app"] [allow-no-project]
 *               [on-project-change="reload"] [embed] [sync-url="false"]>
 *   window.holaShell             the shell element of the page
 *     .project                   active project id ('' = none / personal)
 *     .projectInfo               {id, name, host, owners} or null
 *     .projects / .user          loaded lists ([] / null when signed out)
 *     .setProject(id)            change project (persists, emits event)
 *     .refreshProjects()         reload the projects list
 *   events (bubble from the shell, listen on document):
 *     hola-project-change  {project, previous, info, source}
 *     hola-user-change     {user}
 *     hola-projects-change {projects}
 *     hola-theme-change    {theme, preference}      (dispatched on document)
 *   window.HolaUI
 *     .ready()          Promise<{project, user, projects}> after the first resolution
 *     .platform         {domain, onPlatform, url(sub), host(sub)}
 *     .services         service list used by the navigation
 *     .theme            {get(), set('auto'|'light'|'dark'), resolved()}
 *     .loginURL() / .logoutURL() / .withProject(url, id) / .serviceURL(id, project)
 *     .login([returnTo])  sign in: navigates (top level) or opens a popup (iframes)
 *   single sign-on: when /auth/me answers 401 on a top-level page the shell
 *   goes to /auth/login by itself (once per page every 30 s; not with
 *   [embed], inside iframes, with [no-auto-login] or HolaUIConfig.autoLogin
 *   === false, nor right after "Cerrar sesión").
 */
(function (root, factory) {
  'use strict';
  var api = factory(root);
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis, function (global) {
  'use strict';

  var VERSION = '1.0.0';
  var FALLBACK_DOMAIN = 'hola.cloud';
  var STORE_PROJECT = 'hola.ui.project';
  var STORE_THEME = 'hola.ui.theme';
  // Keys of the user preferences document (Glue GET/PATCH /auth/preferences,
  // stored by the config service): theme 'light'|'dark'|'system', project
  // (last used project id), lang 'en'|'es'|'zh' (future i18n). Free-form:
  // unknown keys are kept. 'ui.project' is the key of the first v1 builds.
  var PREF_PROJECT = 'project';
  var PREF_PROJECT_LEGACY = 'ui.project';
  var PREF_THEME = 'theme';
  // Single sign-on: at most one automatic login per page and window.
  var AUTO_LOGIN_WINDOW_MS = 30000;
  var STORE_AUTO_LOGIN = 'hola.ui.autologin:'; // + pathname (sessionStorage)
  var STORE_LOGGED_OUT = 'hola.ui.loggedout'; // sessionStorage timestamp
  var LOGIN_POPUP_PARAM = 'hola-login'; // ?hola-login=done: end of a popup login

  // Platform hosts (first DNS label) that identify a hola.cloud install.
  var PLATFORM_SUBDOMAINS = [
    'console', 'projects', 'inceptiondb', 'lambda', 'files', 'config', 'instantlogs',
    'run', 'scheduler', 'queues', 'kvnode', 'glue2', 'auth',
  ];

  // Navigation, in display order. id = value of <hola-shell service>.
  var SERVICES = [
    { id: 'console', sub: 'console', label: 'Consola' },
    { id: 'projects', sub: 'projects', label: 'Proyectos' },
    { id: 'inceptiondb', sub: 'inceptiondb', label: 'Bases de datos' },
    { id: 'lambdas', sub: 'lambda', label: 'Lambdas' },
    { id: 'files', sub: 'files', label: 'Archivos' },
    { id: 'config', sub: 'config', label: 'Config' },
    { id: 'logs', sub: 'instantlogs', label: 'Logs' },
    { id: 'run', sub: 'run', label: 'Run' },
    { id: 'scheduler', sub: 'scheduler', label: 'Scheduler' },
    { id: 'queues', sub: 'queues', label: 'Colas' },
    { id: 'kv', sub: 'kvnode', label: 'KV' },
  ];

  // ---------------------------------------------------------------------
  // Pure helpers (unit tested with node, see test/)

  /**
   * derivePlatform works out the base domain of the install from the page
   * location, the same way the console does: <service>.<domain> -> <domain>.
   * An explicit domain (HolaUIConfig.domain, <meta name="hola-domain"> or
   * window.holaDomain) wins. Off-platform hosts fall back to hola.cloud over
   * https; on-platform hosts keep the page scheme and port (local cloud:
   * http + :19000).
   */
  function derivePlatform(loc, explicitDomain) {
    var hostname = String(loc.hostname || '').toLowerCase();
    var domain = explicitDomain ? String(explicitDomain).toLowerCase().replace(/^\.+|\.+$/g, '') : '';
    var onPlatform;
    if (domain) {
      onPlatform = hostname === domain || hostname.slice(-(domain.length + 1)) === '.' + domain;
    } else {
      var labels = hostname.split('.');
      if (labels.length > 1 && PLATFORM_SUBDOMAINS.indexOf(labels[0]) >= 0) {
        domain = labels.slice(1).join('.');
        onPlatform = true;
      } else {
        domain = FALLBACK_DOMAIN;
        onPlatform = hostname === domain || hostname.slice(-(domain.length + 1)) === '.' + domain;
      }
    }
    var scheme = onPlatform ? loc.protocol || 'https:' : 'https:';
    var port = onPlatform ? loc.port || '' : '';
    return {
      domain: domain,
      onPlatform: onPlatform,
      scheme: scheme,
      port: port,
      host: function (sub) {
        return (sub ? sub + '.' : '') + domain;
      },
      url: function (sub) {
        return scheme + '//' + (sub ? sub + '.' : '') + domain + (port ? ':' + port : '');
      },
    };
  }

  /**
   * resolveProject picks the active project: ?project= in the URL wins (even
   * empty: explicit "no project"), then the last used one (preferences or
   * localStorage) if it is still in the list, then none (services that allow
   * project-less resources) or the first project.
   */
  function resolveProject(o) {
    if (o.urlProject !== null && o.urlProject !== undefined) {
      return { project: o.urlProject, source: 'url' };
    }
    var list = Array.isArray(o.projects) ? o.projects : null;
    var known = function (id) {
      return !list || list.some(function (p) { return p && p.id === id; });
    };
    var candidates = [o.prefsProject, o.storedProject];
    for (var i = 0; i < candidates.length; i++) {
      if (candidates[i] && known(candidates[i])) {
        return { project: candidates[i], source: 'prefs' };
      }
    }
    if (!o.allowNone && list && list.length) {
      return { project: list[0].id, source: 'default' };
    }
    return { project: '', source: 'default' };
  }

  /**
   * withProject returns href with ?project=<id> set, or removed when id is
   * empty (keepEmpty: keep an explicit empty ?project= meaning "no project").
   */
  function withProject(href, id, base, keepEmpty) {
    var u = new URL(href, base || undefined);
    if (id || keepEmpty) {
      u.searchParams.set('project', id);
    } else {
      u.searchParams.delete('project');
    }
    return u.toString();
  }

  function sortProjects(list) {
    return list.slice().sort(function (a, b) {
      return String(a.name || a.id || '').localeCompare(String(b.name || b.id || ''), undefined, { sensitivity: 'base' });
    });
  }

  function serviceFor(id) {
    for (var i = 0; i < SERVICES.length; i++) {
      if (SERVICES[i].id === id || SERVICES[i].sub === id) return SERVICES[i];
    }
    return null;
  }

  /** themeFromPrefs maps the preferences value to the shell's ('system' = 'auto'); '' if unknown. */
  function themeFromPrefs(v) {
    if (v === 'light' || v === 'dark') return v;
    if (v === 'system' || v === 'auto') return 'auto';
    return '';
  }

  /** themeToPrefs maps the shell's theme preference to the stored value. */
  function themeToPrefs(pref) {
    return pref === 'light' || pref === 'dark' ? pref : 'system';
  }

  /** projectFromPrefs reads the last used project of a preferences document. */
  function projectFromPrefs(doc) {
    if (!doc || typeof doc !== 'object') return '';
    if (typeof doc[PREF_PROJECT] === 'string') return doc[PREF_PROJECT];
    if (typeof doc[PREF_PROJECT_LEGACY] === 'string') return doc[PREF_PROJECT_LEGACY];
    return '';
  }

  /**
   * autoLoginDecision: what the shell does when the user is signed out.
   * 'redirect' (go to /auth/login by itself) only for a real 401 (Glue with
   * single sign-on; older Glue answered 200 + {"error"}) on a top-level,
   * non embedded page that did not opt out, not right after a logout and
   * not if this page already tried in the last AUTO_LOGIN_WINDOW_MS (loop
   * guard: the login page shows up or the attempt failed). Otherwise
   * 'button' ("Iniciar sesión").
   */
  function autoLoginDecision(o) {
    if (o.status !== 401 || o.embed || o.framed || o.optOut) return 'button';
    var win = o.windowMs || AUTO_LOGIN_WINDOW_MS;
    if (o.loggedOut && Math.abs(o.now - o.loggedOut) < win * 2) return 'button';
    if (o.lastAttempt && Math.abs(o.now - o.lastAttempt) < win) return 'button';
    return 'redirect';
  }

  /** popupReturnTo marks a return path as the end of a popup login. */
  function popupReturnTo(path) {
    var u = new URL(path, 'http://x');
    u.searchParams.set(LOGIN_POPUP_PARAM, 'done');
    return u.pathname + u.search + u.hash;
  }

  var pure = {
    VERSION: VERSION,
    AUTO_LOGIN_WINDOW_MS: AUTO_LOGIN_WINDOW_MS,
    autoLoginDecision: autoLoginDecision,
    popupReturnTo: popupReturnTo,
    themeFromPrefs: themeFromPrefs,
    themeToPrefs: themeToPrefs,
    projectFromPrefs: projectFromPrefs,
    SERVICES: SERVICES,
    derivePlatform: derivePlatform,
    resolveProject: resolveProject,
    withProject: withProject,
    sortProjects: sortProjects,
    serviceFor: serviceFor,
  };

  if (typeof document === 'undefined' || typeof customElements === 'undefined') {
    return pure; // node (tests)
  }

  // ---------------------------------------------------------------------
  // Browser runtime

  var config = global.HolaUIConfig || {};
  var doc = document;
  var params = new URLSearchParams(global.location.search);

  function metaContent(name) {
    var m = doc.querySelector('meta[name="' + name + '"]');
    return m ? m.getAttribute('content') : '';
  }

  var platform = derivePlatform(global.location, config.domain || metaContent('hola-domain') || global.holaDomain || '');
  if (typeof global.holaDomain === 'undefined') global.holaDomain = platform.domain;
  if (typeof global.holaURL === 'undefined') global.holaURL = platform.url;

  function storageGet(key) {
    try { return global.localStorage.getItem(key) || ''; } catch (e) { return ''; }
  }
  function storageSet(key, value) {
    try {
      if (value) global.localStorage.setItem(key, value);
      else global.localStorage.removeItem(key);
    } catch (e) { /* private mode */ }
  }
  function sessionGet(key) {
    try { return global.sessionStorage.getItem(key) || ''; } catch (e) { return ''; }
  }
  function sessionSet(key, value) {
    try { global.sessionStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }

  function isPlatformOrigin(origin) {
    try {
      var u = new URL(origin);
      return u.protocol === platform.scheme && (u.port || '') === platform.port &&
        (u.hostname === platform.domain || u.hostname.slice(-(platform.domain.length + 1)) === '.' + platform.domain);
    } catch (e) {
      return false;
    }
  }

  function loginURL(returnTo) {
    var target = returnTo || global.location.pathname + global.location.search + global.location.hash;
    return (config.loginURL || '/auth/login') + '?return_to=' + encodeURIComponent(target);
  }

  function logoutURL() {
    return (config.logoutURL || '/auth/logout') + '?return_to=' + encodeURIComponent('/');
  }

  var framed = (function () {
    try { return global.top !== global; } catch (e) { return true; }
  })();

  function absoluteURL(path) {
    return new URL(path, global.location.href).toString();
  }

  /**
   * login signs the user in on this host. Top-level pages navigate to
   * /auth/login (single sign-on: back at once when already signed in on
   * the platform). Inside an iframe (console tabs) the login opens in a
   * popup, because the authority's login page refuses to be framed; the
   * popup ends on this host with ?hola-login=done, tells this frame and
   * closes, and the frame reloads. Popup blocked: the top window goes to
   * the login of this host instead.
   */
  function login(returnTo) {
    var here = global.location.pathname + global.location.search + global.location.hash;
    if (!framed) {
      global.location.assign(loginURL(returnTo || here));
      return;
    }
    var popup = null;
    try {
      popup = global.open(absoluteURL(loginURL(popupReturnTo(returnTo || here))), 'hola-login', 'popup,width=520,height=720');
    } catch (e) { popup = null; }
    if (popup) return;
    try {
      global.top.location.href = absoluteURL(loginURL(returnTo || here));
    } catch (e) {
      global.location.assign(loginURL(returnTo || here));
    }
  }

  // End of a popup login: tell the frame that opened it and close.
  if (params.get(LOGIN_POPUP_PARAM) === 'done') {
    var notified = false;
    try {
      if (global.opener && global.opener !== global) {
        global.opener.postMessage({ type: 'hola:login-done' }, global.location.origin);
        notified = true;
      }
    } catch (e) { /* ignore */ }
    if (notified) {
      try { global.close(); } catch (e) { /* ignore */ }
    }
    if (global.history && global.history.replaceState) {
      var cleaned = new URL(global.location.href);
      cleaned.searchParams.delete(LOGIN_POPUP_PARAM);
      global.history.replaceState(global.history.state, '', cleaned.toString());
      params.delete(LOGIN_POPUP_PARAM);
    }
  }
  // A frame whose popup login finished: reload signed in.
  global.addEventListener('message', function (e) {
    if (e.origin === global.location.origin && e.data && e.data.type === 'hola:login-done') {
      global.location.reload();
    }
  });

  function serviceURL(id, project) {
    var s = serviceFor(id);
    var href = (s ? platform.url(s.sub) : platform.url(id)) + '/';
    return project ? withProject(href, project) : href;
  }

  function fetchJSON(url, opts) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, (opts && opts.timeout) || 6000) : null;
    var init = {
      method: (opts && opts.method) || 'GET',
      credentials: (opts && opts.credentials) || 'include',
      headers: Object.assign({ Accept: 'application/json' }, (opts && opts.headers) || {}),
      signal: ctrl ? ctrl.signal : undefined,
    };
    if (opts && opts.body !== undefined) {
      init.body = JSON.stringify(opts.body);
      init.headers['Content-Type'] = 'application/json';
    }
    return fetch(url, init).then(function (resp) {
      if (timer) clearTimeout(timer);
      if (!resp.ok) {
        var httpErr = new Error('HTTP ' + resp.status);
        httpErr.status = resp.status;
        throw httpErr;
      }
      var type = resp.headers.get('Content-Type') || '';
      if (type.indexOf('json') < 0) throw new Error('not json');
      return resp.json();
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  // --- theme -------------------------------------------------------------

  var darkQuery = global.matchMedia ? global.matchMedia('(prefers-color-scheme: dark)') : null;
  var themeOverride = ''; // from ?theme= or the embedding console (not persisted)

  function storageThemePreference() {
    var stored = storageGet(STORE_THEME);
    return stored === 'light' || stored === 'dark' ? stored : 'auto';
  }

  function themePreference() {
    return themeOverride || storageThemePreference();
  }

  function resolvedTheme() {
    var pref = themePreference();
    if (pref === 'light' || pref === 'dark') return pref;
    return darkQuery && darkQuery.matches ? 'dark' : 'light';
  }

  function applyTheme() {
    var theme = resolvedTheme();
    var el = doc.documentElement;
    el.setAttribute('data-theme', theme);
    el.setAttribute('data-theme-preference', themePreference());
    el.style.colorScheme = theme;
    doc.dispatchEvent(new CustomEvent('hola-theme-change', { detail: { theme: theme, preference: themePreference() } }));
    broadcastTheme(theme);
  }

  function broadcastTheme(theme) {
    // UIs embedded by this page (the console's iframes) follow its theme.
    for (var i = 0; i < global.frames.length; i++) {
      try { global.frames[i].postMessage({ type: 'hola:theme', theme: theme }, '*'); } catch (e) { /* ignore */ }
    }
  }

  // prefsWriter(patch) saves to the user preferences; set by the shell once
  // /auth/preferences answered (null: localStorage only).
  var prefsWriter = null;

  function setThemePreference(pref, opts) {
    if (pref !== 'light' && pref !== 'dark') pref = 'auto';
    themeOverride = '';
    storageSet(STORE_THEME, pref === 'auto' ? '' : pref);
    applyTheme();
    if (prefsWriter && !(opts && opts.persist === false)) {
      var patch = {};
      patch[PREF_THEME] = themeToPrefs(pref);
      prefsWriter(patch);
    }
  }

  var urlTheme = params.get('theme');
  if (urlTheme === 'light' || urlTheme === 'dark') themeOverride = urlTheme;
  applyTheme();
  if (darkQuery) {
    var onScheme = function () { if (themePreference() === 'auto') applyTheme(); };
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', onScheme);
    else if (darkQuery.addListener) darkQuery.addListener(onScheme);
  }

  global.addEventListener('message', function (e) {
    var data = e.data;
    if (!data || typeof data !== 'object' || !isPlatformOrigin(e.origin)) return;
    if (data.type === 'hola:hello' && e.source) {
      try { e.source.postMessage({ type: 'hola:theme', theme: resolvedTheme() }, e.origin); } catch (err) { /* ignore */ }
    } else if (data.type === 'hola:theme' && e.source === global.parent && global.parent !== global) {
      if (data.theme === 'light' || data.theme === 'dark') {
        themeOverride = data.theme;
        applyTheme();
      }
    }
  });
  if (global.parent !== global) {
    try { global.parent.postMessage({ type: 'hola:hello' }, '*'); } catch (e) { /* ignore */ }
  }

  // --- ready -------------------------------------------------------------

  var readyResolve;
  var readyPromise = new Promise(function (resolve) { readyResolve = resolve; });
  var readyDone = false;
  function markReady(value) {
    if (readyDone) return;
    readyDone = true;
    readyResolve(value);
  }
  // pages without a <hola-shell> still get ready() (the URL decides)
  function readyWithoutShell() {
    if (!doc.querySelector('hola-shell')) {
      markReady({ project: params.has('project') ? params.get('project') || '' : '', user: null, projects: [] });
    }
  }

  // --- markup --------------------------------------------------------------

  var ICONS = {
    logo: '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true" focusable="false">' +
      '<rect width="32" height="32" rx="8" fill="var(--hola-color-primary, #4451d9)"/>' +
      '<path d="M10.5 22.5h11.2a4.3 4.3 0 0 0 .6-8.56 6 6 0 0 0-11.55 1.3A3.65 3.65 0 0 0 10.5 22.5Z" fill="#fff"/>' +
      '<circle cx="13.6" cy="18.3" r="1.15" fill="var(--hola-color-primary, #4451d9)"/>' +
      '<circle cx="18.4" cy="18.3" r="1.15" fill="var(--hola-color-primary, #4451d9)"/></svg>',
    chevron: '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" focusable="false"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    menu: '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><path d="M3 5.5h14M3 10h14M3 14.5h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    check: '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="m3.5 8.5 3 3 6-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  var STYLE = [
    ':host{display:flex;flex-direction:column;min-height:100vh;min-height:100dvh;',
    'font-family:var(--hola-font-sans,system-ui,sans-serif);color:var(--hola-color-text,#0f172a);}',
    ':host([layout="app"]){height:100vh;height:100dvh;min-height:0;overflow:hidden;}',
    '*,*::before,*::after{box-sizing:border-box;}',
    '[hidden]{display:none!important;}',
    '.top{position:sticky;top:0;z-index:var(--hola-z-shell,100);background:var(--hola-color-surface,#fff);',
    'border-bottom:1px solid var(--hola-color-border,#dfe3ec);flex:none;}',
    ':host([embed]) .top,:host([embed]) .skip{display:none!important;}',
    '.bar{display:flex;align-items:center;gap:8px;height:var(--hola-shell-bar-height,52px);padding:0 16px;min-width:0;}',
    '.brand{display:inline-flex;align-items:center;gap:8px;color:inherit;text-decoration:none;font-weight:700;',
    'font-size:15px;letter-spacing:-0.01em;border-radius:8px;padding:4px;margin-left:-4px;flex:none;}',
    '.brand svg{display:block;}',
    '.sep{color:var(--hola-color-border-strong,#c5cbd8);font-size:20px;font-weight:300;flex:none;}',
    '.spacer{flex:1 1 auto;}',
    'button{font:inherit;color:inherit;}',
    '.ctl{display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 10px;border:1px solid transparent;',
    'border-radius:8px;background:transparent;cursor:pointer;min-width:0;font-size:14px;}',
    '.ctl:hover{background:var(--hola-color-surface-hover,#e9ecf5);}',
    '.ctl[aria-expanded="true"]{background:var(--hola-color-surface-2,#f1f3f9);border-color:var(--hola-color-border,#dfe3ec);}',
    'a:focus-visible,button:focus-visible,input:focus-visible{outline:2px solid var(--hola-color-focus,#5666f5);outline-offset:2px;}',
    '.project{position:relative;min-width:0;}',
    '.project .ctl{max-width:min(320px,40vw);}',
    '.project .name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;}',
    '.project .name.is-placeholder{font-weight:500;color:var(--hola-color-text-muted,#526077);}',
    '.chev{flex:none;color:var(--hola-color-text-muted,#526077);display:inline-flex;}',
    '.pop{position:absolute;top:calc(100% + 6px);z-index:var(--hola-z-popover,200);min-width:280px;max-width:min(380px,calc(100vw - 24px));',
    'background:var(--hola-color-surface,#fff);color:var(--hola-color-text,#0f172a);border:1px solid var(--hola-color-border,#dfe3ec);',
    'border-radius:12px;box-shadow:var(--hola-shadow-lg,0 16px 40px rgba(15,23,42,.16));padding:6px;}',
    '.pop.left{left:0;}.pop.right{right:0;}',
    '.filter{width:100%;height:34px;padding:0 10px;margin-bottom:6px;border:1px solid var(--hola-color-border-strong,#c5cbd8);',
    'border-radius:8px;background:var(--hola-color-surface,#fff);color:inherit;font:inherit;font-size:14px;}',
    '.filter:focus{outline:none;border-color:var(--hola-color-focus,#5666f5);box-shadow:0 0 0 3px var(--hola-color-primary-soft,#eceeff);}',
    '.list{list-style:none;margin:0;padding:0;max-height:min(320px,50vh);overflow:auto;}',
    '.opt{display:flex;align-items:center;gap:8px;padding:8px 10px;border-radius:8px;cursor:pointer;font-size:14px;min-width:0;}',
    '.opt .txt{display:flex;flex-direction:column;min-width:0;flex:1;}',
    '.opt .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '.opt .m{font-family:var(--hola-font-mono,monospace);font-size:11px;color:var(--hola-color-text-muted,#526077);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '.opt .ck{flex:none;width:14px;color:var(--hola-color-primary-text,#3d4bd6);visibility:hidden;display:inline-flex;}',
    '.opt[aria-selected="true"] .ck{visibility:visible;}',
    '.opt[aria-selected="true"] .t{font-weight:600;}',
    '.opt:hover,.opt.is-active{background:var(--hola-color-surface-2,#f1f3f9);}',
    '.opt.is-active{box-shadow:inset 2px 0 0 var(--hola-color-primary,#4451d9);}',
    '.empty{padding:10px;font-size:13px;color:var(--hola-color-text-muted,#526077);}',
    '.popfoot{border-top:1px solid var(--hola-color-border,#dfe3ec);margin-top:6px;padding-top:6px;}',
    '.item{display:flex;align-items:center;gap:8px;width:100%;padding:8px 10px;border:0;border-radius:8px;background:transparent;',
    'color:inherit;text-decoration:none;font-size:14px;text-align:left;cursor:pointer;}',
    '.item:hover,.item:focus{background:var(--hola-color-surface-2,#f1f3f9);outline:none;}',
    '.item:focus-visible{box-shadow:inset 0 0 0 2px var(--hola-color-focus,#5666f5);}',
    '.item .ck{width:14px;display:inline-flex;visibility:hidden;color:var(--hola-color-primary-text,#3d4bd6);}',
    '.item[aria-checked="true"] .ck{visibility:visible;}',
    '.grouplabel{padding:8px 10px 2px;font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:.06em;color:var(--hola-color-text-muted,#526077);}',
    '.user{position:relative;flex:none;}',
    '.avatar{width:28px;height:28px;border-radius:50%;flex:none;display:inline-flex;align-items:center;justify-content:center;',
    'background:var(--hola-color-primary-soft,#eceeff);color:var(--hola-color-primary-text,#3d4bd6);font-size:12px;font-weight:700;',
    'background-size:cover;background-position:center;text-transform:uppercase;overflow:hidden;}',
    '.uname{max-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',
    '.menuhead{padding:8px 10px;display:flex;flex-direction:column;gap:2px;border-bottom:1px solid var(--hola-color-border,#dfe3ec);margin-bottom:4px;}',
    '.menuhead strong{font-size:14px;}.menuhead span{font-size:12px;color:var(--hola-color-text-muted,#526077);overflow:hidden;text-overflow:ellipsis;}',
    '.sepline{height:1px;background:var(--hola-color-border,#dfe3ec);margin:4px 0;}',
    '.login{display:inline-flex;align-items:center;height:34px;padding:0 14px;border-radius:8px;background:var(--hola-color-primary,#4451d9);',
    'color:var(--hola-color-on-primary,#fff);text-decoration:none;font-size:14px;font-weight:600;}',
    '.login:hover{background:var(--hola-color-primary-hover,#3a46c4);}',
    '.menubtn{display:none;width:36px;height:36px;padding:0;justify-content:center;}',
    'nav{border-top:1px solid var(--hola-color-border,#dfe3ec);}',
    'nav ul{list-style:none;margin:0;padding:0 12px;display:flex;gap:2px;height:var(--hola-shell-nav-height,40px);align-items:stretch;',
    'overflow-x:auto;scrollbar-width:none;}',
    'nav ul::-webkit-scrollbar{display:none;}',
    'nav li{display:flex;}nav li>a{flex:1 1 auto;}',
    'nav a{display:flex;align-items:center;padding:0 10px;color:var(--hola-color-text-muted,#526077);text-decoration:none;font-size:14px;',
    'font-weight:500;white-space:nowrap;border-bottom:2px solid transparent;margin-bottom:-1px;}',
    'nav a:hover{color:var(--hola-color-text,#0f172a);}',
    'nav a[aria-current="page"]{color:var(--hola-color-text,#0f172a);border-bottom-color:var(--hola-color-primary,#4451d9);font-weight:600;}',
    'nav a:focus-visible{outline-offset:-2px;}',
    '.content{flex:1 1 auto;position:relative;min-height:0;display:flex;flex-direction:column;}',
    '.content:focus{outline:none;}',
    ':host([layout="app"]) .content{overflow:hidden;}',
    ':host([layout="app"]) .content ::slotted(*){flex:1 1 auto;min-height:0;}',
    '.skip{position:absolute;left:8px;top:-60px;z-index:calc(var(--hola-z-shell,100) + 1);padding:8px 12px;border-radius:8px;',
    'background:var(--hola-color-primary,#4451d9);color:#fff;text-decoration:none;font-size:14px;}',
    '.skip:focus{top:8px;}',
    '@media (max-width:760px){',
    '.bar{padding:0 8px;gap:4px;}',
    '.menubtn{display:inline-flex;}',
    '.wordmark,.sep,.uname,.user .chev{display:none;}',
    '.project .ctl{max-width:calc(100vw - 150px);}',
    '.pop,.pop.left,.pop.right{position:fixed;left:8px;right:8px;top:calc(var(--hola-shell-bar-height,52px) + 4px);min-width:0;max-width:none;}',
    'nav{display:none;}',
    'nav.is-open{display:block;}',
    'nav ul{flex-direction:column;height:auto;padding:6px 8px 10px;gap:0;}',
    'nav a{padding:10px 12px;border-bottom:0;border-left:3px solid transparent;border-radius:0 8px 8px 0;margin:0;}',
    'nav a[aria-current="page"]{border-left-color:var(--hola-color-primary,#4451d9);background:var(--hola-color-surface-2,#f1f3f9);}',
    '}',
    '@media (prefers-reduced-motion:no-preference){.ctl,.opt,.item,nav a{transition:background 120ms,color 120ms,border-color 120ms;}}',
  ].join('');

  var TEMPLATE = '' +
    '<style>' + STYLE + '</style>' +
    '<a class="skip" href="#content" part="skip">Saltar al contenido</a>' +
    '<div class="top" part="top">' +
    '<header class="bar" part="bar">' +
    '<button type="button" class="ctl menubtn" aria-expanded="false" aria-controls="nav" aria-label="Mostrar servicios">' + ICONS.menu + '</button>' +
    '<a class="brand" part="brand" href="#">' + ICONS.logo + '<span class="wordmark">hola.cloud</span></a>' +
    '<span class="sep" aria-hidden="true">/</span>' +
    '<div class="project" hidden>' +
    '<button type="button" class="ctl ptrigger" aria-haspopup="listbox" aria-expanded="false" aria-controls="ppop">' +
    '<span class="name">Proyecto</span><span class="chev">' + ICONS.chevron + '</span></button>' +
    '<div class="pop left" id="ppop" hidden>' +
    '<input class="filter" type="text" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="plist" ' +
    'aria-label="Buscar proyecto" placeholder="Buscar proyecto…" autocomplete="off" spellcheck="false">' +
    '<ul class="list" id="plist" role="listbox" aria-label="Proyectos"></ul>' +
    '<div class="popfoot"><a class="item allprojects" href="#">Ver todos los proyectos</a></div>' +
    '</div></div>' +
    '<div class="spacer"></div>' +
    '<slot name="actions"></slot>' +
    '<div class="user">' +
    '<a class="login" href="#" hidden>Iniciar sesión</a>' +
    '<button type="button" class="ctl ubtn" aria-haspopup="menu" aria-expanded="false" aria-controls="umenu" hidden>' +
    '<span class="avatar" aria-hidden="true"></span><span class="uname"></span><span class="chev">' + ICONS.chevron + '</span></button>' +
    '<div class="pop right" id="umenu" role="menu" aria-label="Cuenta" hidden>' +
    '<div class="menuhead" role="none"><strong class="mname"></strong><span class="memail"></span></div>' +
    '<div class="grouplabel" role="none" id="tlabel">Tema</div>' +
    '<div role="group" aria-labelledby="tlabel">' +
    '<button type="button" class="item" role="menuitemradio" data-theme="auto" aria-checked="false"><span class="ck">' + ICONS.check + '</span>Automático</button>' +
    '<button type="button" class="item" role="menuitemradio" data-theme="light" aria-checked="false"><span class="ck">' + ICONS.check + '</span>Claro</button>' +
    '<button type="button" class="item" role="menuitemradio" data-theme="dark" aria-checked="false"><span class="ck">' + ICONS.check + '</span>Oscuro</button>' +
    '</div>' +
    '<div class="sepline" role="separator"></div>' +
    '<a class="item logout" role="menuitem" href="#">Cerrar sesión</a>' +
    '</div></div>' +
    '</header>' +
    '<nav id="nav" aria-label="Servicios de hola.cloud" part="nav"><ul></ul></nav>' +
    '</div>' +
    '<div class="content" id="content" part="content" tabindex="-1"><slot></slot></div>';

  // --- element -------------------------------------------------------------

  var uid = 0;

  function HolaShell() {
    // Reflect.construct keeps this working without class syntax transpilers.
    return Reflect.construct(HTMLElement, [], HolaShell);
  }
  HolaShell.prototype = Object.create(HTMLElement.prototype);
  HolaShell.prototype.constructor = HolaShell;
  Object.setPrototypeOf(HolaShell, HTMLElement);

  var proto = HolaShell.prototype;

  proto.connectedCallback = function () {
    if (this._init) return;
    this._init = true;
    this._uid = ++uid;
    this._project = '';
    this._projects = [];
    this._user = undefined; // undefined = loading, null = signed out
    this._prefs = null; // {url} when the preferences endpoint answered
    this._activeIndex = -1;

    this.embed = this.hasAttribute('embed') || params.has('embed');
    if (this.embed && !this.hasAttribute('embed')) this.setAttribute('embed', '');
    this.service = this.getAttribute('service') || this._detectService();
    this.allowNone = this.hasAttribute('allow-no-project');

    if (!global.holaShell) global.holaShell = this;

    var sr = this.attachShadow({ mode: 'open' });
    sr.innerHTML = TEMPLATE;
    this._$ = function (sel) { return sr.querySelector(sel); };
    this._renderNav();
    this._wire();
    this._renderTheme();

    // synchronous first guess so apps reading holaShell.project early get a value
    var urlProject = params.has('project') ? params.get('project') || '' : null;
    if (urlProject === null && this.hasAttribute('project')) urlProject = this.getAttribute('project');
    this._urlProject = urlProject;
    this._project = urlProject !== null ? urlProject : storageGet(STORE_PROJECT);
    this._renderProject();

    if (this.embed) {
      markReady({ project: this._project, user: null, projects: [] });
      return;
    }
    this._load();
  };

  proto._detectService = function () {
    var first = String(global.location.hostname).split('.')[0];
    var s = serviceFor(first);
    return s ? s.id : '';
  };

  proto._emit = function (name, detail) {
    this.dispatchEvent(new CustomEvent(name, { detail: detail, bubbles: true, composed: true }));
  };

  proto._load = function () {
    var self = this;
    var safety = setTimeout(function () { self._finishInit(); }, 8000);
    var meStatus = 0;
    var me = fetchJSON(config.meURL || '/auth/me').then(function (u) {
      return u && !u.error && u.id ? u : null;
    }, function (err) {
      meStatus = (err && err.status) || 0;
      return null;
    });

    me.then(function (user) {
      if (!user && self._autoLogin(meStatus)) {
        clearTimeout(safety);
        return; // navigating to the login
      }
      self._setUser(user);
      if (!user) {
        clearTimeout(safety);
        self._finishInit();
        return;
      }
      Promise.all([self.refreshProjects(), self._loadPrefs()]).then(function () {
        clearTimeout(safety);
        self._finishInit();
      });
    });
  };

  // Single sign-on: signed out (401) on a top-level page -> /auth/login by
  // itself, with a loop guard (see autoLoginDecision).
  proto._autoLogin = function (status) {
    var key = STORE_AUTO_LOGIN + global.location.pathname;
    var loggedOut = Number(sessionGet(STORE_LOGGED_OUT)) || 0;
    var decision = autoLoginDecision({
      status: status,
      embed: this.embed,
      framed: framed,
      optOut: this.hasAttribute('no-auto-login') || config.autoLogin === false,
      lastAttempt: Number(sessionGet(key)) || 0,
      loggedOut: loggedOut,
      now: Date.now(),
    });
    if (loggedOut) {
      try { global.sessionStorage.removeItem(STORE_LOGGED_OUT); } catch (e) { /* ignore */ }
    }
    if (decision !== 'redirect') return false;
    sessionSet(key, String(Date.now()));
    global.location.replace(loginURL());
    return true;
  };

  proto._finishInit = function () {
    if (this._initDone) return;
    this._initDone = true;
    var r = resolveProject({
      urlProject: this._urlProject,
      prefsProject: this._prefsProject || '',
      storedProject: storageGet(STORE_PROJECT),
      projects: this._user ? this._projects : null,
      allowNone: this.allowNone,
    });
    var previous = this._project;
    this._project = r.project;
    this._source = r.source;
    this._renderProject();
    this._syncURL();
    if (r.project && r.source !== 'url') storageSet(STORE_PROJECT, r.project);
    if (previous !== r.project) {
      this._emit('hola-project-change', { project: r.project, previous: previous, info: this.projectInfo, source: r.source, initial: true });
    }
    markReady({ project: this._project, user: this._user || null, projects: this._projects });
  };

  /** refreshProjects reloads the projects list (Glue /auth/projects on this host). */
  proto.refreshProjects = function () {
    var self = this;
    var primary = config.projectsURL || '/auth/projects';
    return fetchJSON(primary)
      .catch(function () {
        // older Glue: the Projects API (cross-origin: only works where CORS allows it)
        return fetchJSON(platform.url('projects') + '/v0/projects');
      })
      .then(function (list) {
        return Array.isArray(list) ? list.filter(function (p) { return p && p.id; }) : [];
      }, function () { return []; })
      .then(function (list) {
        self._projects = sortProjects(list);
        self._renderProject();
        self._emit('hola-projects-change', { projects: self._projects });
        return self._projects;
      });
  };

  // User preferences: Glue's /auth/preferences on this same origin (config
  // is the source of truth). localStorage stays as the cache and the
  // fallback when the endpoint is missing (older Glue: 404), the user is
  // signed out (401) or config is down (502).
  proto._loadPrefs = function () {
    var self = this;
    // HolaUIConfig.prefsURL: another endpoint, or '' to keep them local only
    var url = config.prefsURL !== undefined ? config.prefsURL : '/auth/preferences';
    if (!url || sessionGet('hola.ui.prefs') === 'off') return Promise.resolve();
    return fetchJSON(url, { timeout: 2500 }).then(function (doc) {
      if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new Error('not an object');
      self._prefs = { url: url };
      self._prefsProject = projectFromPrefs(doc);
      var theme = themeFromPrefs(doc[PREF_THEME]);
      if (theme && theme !== storageThemePreference()) {
        // another service (or device) changed it: follow, without writing back
        storageSet(STORE_THEME, theme === 'auto' ? '' : theme);
        if (!themeOverride) applyTheme();
      }
      prefsWriter = function (patch) { self._writePrefs(patch); };
    }).catch(function () {
      // Not available here: localStorage only, no retries in this browser
      // session.
      sessionSet('hola.ui.prefs', 'off');
    });
  };

  proto._writePrefs = function (patch) {
    if (!this._prefs) return;
    fetchJSON(this._prefs.url, { method: 'PATCH', body: patch }).catch(function () { /* best effort */ });
  };

  proto._savePrefs = function (id) {
    if (!id) return;
    storageSet(STORE_PROJECT, id);
    var body = {};
    body[PREF_PROJECT] = id;
    this._writePrefs(body);
  };

  proto._syncURL = function () {
    if (this.embed || this.getAttribute('sync-url') === 'false' || !global.history || !global.history.replaceState) return;
    var current = global.location.href;
    var next = withProject(current, this._project, null, this.allowNone);
    if (next !== current) {
      // keep history.state: routers (vue-router) store their own data there
      global.history.replaceState(global.history.state, '', next);
    }
  };

  proto._setUser = function (user) {
    this._user = user;
    var $ = this._$;
    var signedIn = !!user;
    $('.login').hidden = signedIn;
    $('.login').href = loginURL();
    $('.ubtn').hidden = !signedIn;
    $('.project').hidden = !signedIn;
    $('.sep').hidden = !signedIn;
    if (signedIn) {
      var name = user.nick || user.name || user.email || user.id;
      $('.uname').textContent = name;
      $('.mname').textContent = name;
      $('.memail').textContent = user.email || user.id || '';
      $('.ubtn').setAttribute('aria-label', 'Cuenta de ' + name);
      var av = $('.avatar');
      av.textContent = '';
      av.style.backgroundImage = '';
      if (user.picture && /^https:\/\//.test(user.picture)) {
        av.style.backgroundImage = 'url("' + String(user.picture).replace(/["\\\n\r]/g, '') + '")';
      } else {
        av.textContent = String(name).slice(0, 1);
      }
      $('.logout').href = logoutURL();
    }
    this._emit('hola-user-change', { user: user });
  };

  proto._renderNav = function () {
    var ul = this._$('nav ul');
    ul.textContent = '';
    var list = config.services || SERVICES;
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      var li = doc.createElement('li');
      var a = doc.createElement('a');
      a.textContent = s.label;
      a.dataset.service = s.id;
      if (s.id === this.service) a.setAttribute('aria-current', 'page');
      li.appendChild(a);
      ul.appendChild(li);
    }
    this._updateLinks();
  };

  proto._updateLinks = function () {
    var p = this._project;
    var links = this._$('nav ul').querySelectorAll('a');
    for (var i = 0; i < links.length; i++) {
      links[i].href = serviceURL(links[i].dataset.service, p);
    }
    this._$('.brand').href = serviceURL('console', p);
    this._$('.brand').setAttribute('aria-label', 'hola.cloud: ir a la consola');
    // "all projects": the console hub with an explicit empty project
    this._$('.allprojects').href = platform.url('console') + '/?project=';
    if (this.service === 'console') this._$('.allprojects').href = '?project=';
  };

  proto._renderProject = function () {
    var $ = this._$;
    var info = this.projectInfo;
    var name = $('.project .name');
    var label;
    if (this._project) {
      label = info ? info.name || info.id : this._project;
    } else {
      label = this.allowNone ? 'Sin proyecto' : 'Elige un proyecto';
    }
    name.textContent = label;
    name.classList.toggle('is-placeholder', !this._project);
    $('.ptrigger').setAttribute('aria-label', 'Proyecto: ' + label + '. Cambiar de proyecto');
    this._updateLinks();
    if (!$('#ppop').hidden) this._renderOptions();
  };

  proto._options = function () {
    var q = this._$('.filter').value.trim().toLowerCase();
    var out = [];
    if (this.allowNone) out.push({ id: '', name: 'Sin proyecto', meta: 'recursos personales' });
    for (var i = 0; i < this._projects.length; i++) {
      var p = this._projects[i];
      out.push({ id: p.id, name: p.name || p.id, meta: p.id });
    }
    if (!q) return out;
    return out.filter(function (o) {
      return o.name.toLowerCase().indexOf(q) >= 0 || o.id.toLowerCase().indexOf(q) >= 0;
    });
  };

  proto._renderOptions = function () {
    var ul = this._$('#plist');
    var opts = this._options();
    this._visible = opts;
    ul.textContent = '';
    if (!opts.length) {
      var e = doc.createElement('li');
      e.className = 'empty';
      e.setAttribute('role', 'presentation');
      e.textContent = this._projects.length ? 'Ningún proyecto coincide' : 'Todavía no tienes proyectos';
      ul.appendChild(e);
    }
    var selectedIndex = -1;
    for (var i = 0; i < opts.length; i++) {
      var o = opts[i];
      var li = doc.createElement('li');
      li.className = 'opt';
      li.id = 'popt-' + this._uid + '-' + i;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', o.id === this._project ? 'true' : 'false');
      if (o.id === this._project) selectedIndex = i;
      li.dataset.index = String(i);
      var ck = doc.createElement('span');
      ck.className = 'ck';
      ck.innerHTML = ICONS.check;
      var txt = doc.createElement('span');
      txt.className = 'txt';
      var t = doc.createElement('span');
      t.className = 't';
      t.textContent = o.name;
      var m = doc.createElement('span');
      m.className = 'm';
      m.textContent = o.meta;
      txt.appendChild(t);
      txt.appendChild(m);
      li.appendChild(ck);
      li.appendChild(txt);
      ul.appendChild(li);
    }
    if (this._activeIndex < 0 || this._activeIndex >= opts.length) {
      this._activeIndex = selectedIndex >= 0 ? selectedIndex : (opts.length ? 0 : -1);
    }
    this._highlight();
  };

  proto._highlight = function () {
    var ul = this._$('#plist');
    var items = ul.querySelectorAll('.opt');
    var filter = this._$('.filter');
    filter.removeAttribute('aria-activedescendant');
    for (var i = 0; i < items.length; i++) {
      var active = i === this._activeIndex;
      items[i].classList.toggle('is-active', active);
      if (active) {
        filter.setAttribute('aria-activedescendant', items[i].id);
        if (items[i].scrollIntoView) items[i].scrollIntoView({ block: 'nearest' });
      }
    }
  };

  proto._renderTheme = function () {
    var pref = themePreference();
    var items = this.shadowRoot.querySelectorAll('[role="menuitemradio"]');
    for (var i = 0; i < items.length; i++) {
      items[i].setAttribute('aria-checked', items[i].dataset.theme === pref ? 'true' : 'false');
    }
  };

  // popovers

  proto._open = function (which) {
    this._closeAll(which);
    var $ = this._$;
    if (which === 'project') {
      $('#ppop').hidden = false;
      $('.ptrigger').setAttribute('aria-expanded', 'true');
      $('.filter').value = '';
      this._activeIndex = -1;
      this._renderOptions();
      $('.filter').focus();
    } else if (which === 'user') {
      $('#umenu').hidden = false;
      $('.ubtn').setAttribute('aria-expanded', 'true');
      this._renderTheme();
      var items = this._menuItems();
      if (items.length) items[0].focus();
    }
  };

  proto._closeAll = function (except, restoreFocus) {
    var $ = this._$;
    if (except !== 'project' && !$('#ppop').hidden) {
      $('#ppop').hidden = true;
      $('.ptrigger').setAttribute('aria-expanded', 'false');
      if (restoreFocus) $('.ptrigger').focus();
    }
    if (except !== 'user' && !$('#umenu').hidden) {
      $('#umenu').hidden = true;
      $('.ubtn').setAttribute('aria-expanded', 'false');
      if (restoreFocus) $('.ubtn').focus();
    }
  };

  proto._menuItems = function () {
    return Array.prototype.slice.call(this._$('#umenu').querySelectorAll('[role^="menuitem"]'));
  };

  proto._choose = function (index) {
    var o = this._visible && this._visible[index];
    if (!o) return;
    this._closeAll(null, true);
    this.setProject(o.id, { source: 'user' });
  };

  proto._wire = function () {
    var self = this;
    var $ = this._$;

    $('.skip').addEventListener('click', function (e) {
      e.preventDefault();
      $('.content').focus();
    });

    // inside an iframe the login opens in a popup (see login())
    $('.login').addEventListener('click', function (e) {
      if (!framed || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      login();
    });
    // right after "Cerrar sesión" the page shows the button instead of
    // signing in again
    $('.logout').addEventListener('click', function () {
      sessionSet(STORE_LOGGED_OUT, String(Date.now()));
    });

    $('.menubtn').addEventListener('click', function () {
      var nav = $('nav');
      var open = !nav.classList.contains('is-open');
      nav.classList.toggle('is-open', open);
      $('.menubtn').setAttribute('aria-expanded', open ? 'true' : 'false');
      $('.menubtn').setAttribute('aria-label', open ? 'Ocultar servicios' : 'Mostrar servicios');
    });

    $('.ptrigger').addEventListener('click', function () {
      if ($('#ppop').hidden) self._open('project');
      else self._closeAll(null, true);
    });
    $('.ptrigger').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        self._open('project');
      }
    });

    var filter = $('.filter');
    filter.addEventListener('input', function () {
      self._activeIndex = 0;
      self._renderOptions();
    });
    filter.addEventListener('keydown', function (e) {
      var n = self._visible ? self._visible.length : 0;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (n) self._activeIndex = (self._activeIndex + 1) % n;
        self._highlight();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (n) self._activeIndex = (self._activeIndex - 1 + n) % n;
        self._highlight();
      } else if (e.key === 'Home' && n) {
        e.preventDefault();
        self._activeIndex = 0;
        self._highlight();
      } else if (e.key === 'End' && n) {
        e.preventDefault();
        self._activeIndex = n - 1;
        self._highlight();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        self._choose(self._activeIndex);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        self._closeAll(null, true);
      }
    });
    $('#plist').addEventListener('mousedown', function (e) { e.preventDefault(); });
    $('#plist').addEventListener('click', function (e) {
      var li = e.target.closest ? e.target.closest('.opt') : null;
      if (li) self._choose(parseInt(li.dataset.index, 10));
    });
    $('#ppop').addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        self._closeAll(null, true);
      }
    });

    $('.ubtn').addEventListener('click', function () {
      if ($('#umenu').hidden) self._open('user');
      else self._closeAll(null, true);
    });
    $('.ubtn').addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        self._open('user');
        if (e.key === 'ArrowUp') {
          var items = self._menuItems();
          items[items.length - 1].focus();
        }
      }
    });
    $('#umenu').addEventListener('keydown', function (e) {
      var items = self._menuItems();
      var i = items.indexOf(self.shadowRoot.activeElement);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        items[(i + 1) % items.length].focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        items[(i - 1 + items.length) % items.length].focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        items[0].focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        items[items.length - 1].focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        self._closeAll(null, true);
      } else if (e.key === 'Tab') {
        self._closeAll(null, false);
      }
    });
    $('#umenu').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[role="menuitemradio"]') : null;
      if (b) {
        setThemePreference(b.dataset.theme);
        self._renderTheme();
      }
    });
    doc.addEventListener('hola-theme-change', function () { self._renderTheme(); });

    // close popovers on outside interaction or focus leaving them
    doc.addEventListener('pointerdown', function (e) {
      var path = e.composedPath ? e.composedPath() : [];
      if (path.indexOf($('.project')) < 0 && path.indexOf($('.user')) < 0) self._closeAll();
    }, true);
    this.shadowRoot.addEventListener('focusout', function (e) {
      var to = e.relatedTarget;
      if (!to) return;
      if (!$('#ppop').hidden && !$('.project').contains(to)) self._closeAll('user');
      if (!$('#umenu').hidden && !$('.user').contains(to)) self._closeAll('project');
    });
  };

  Object.defineProperties(proto, {
    project: {
      get: function () { return this._project || ''; },
      set: function (id) { this.setProject(id); },
    },
    projectInfo: {
      get: function () {
        var id = this._project;
        if (!id) return null;
        for (var i = 0; i < (this._projects || []).length; i++) {
          if (this._projects[i].id === id) return this._projects[i];
        }
        return null;
      },
    },
    projects: { get: function () { return (this._projects || []).slice(); } },
    user: { get: function () { return this._user === undefined ? undefined : this._user; } },
  });

  /**
   * setProject changes the active project. With on-project-change="reload"
   * a change made in the selector reloads the page with ?project=<id>
   * (services whose state depends on the project and can not switch live).
   */
  proto.setProject = function (id, opts) {
    id = id ? String(id) : '';
    var source = (opts && opts.source) || 'app';
    if (id === this._project) return;
    if (source === 'user' && this.getAttribute('on-project-change') === 'reload' && !this.embed) {
      this._savePrefs(id);
      var u = new URL(withProject(global.location.href, id, null, true));
      u.hash = '';
      global.location.assign(u.toString());
      return;
    }
    var previous = this._project;
    this._project = id;
    this._urlProject = null;
    this._renderProject();
    this._syncURL();
    if (!(opts && opts.persist === false)) this._savePrefs(id);
    this._emit('hola-project-change', { project: id, previous: previous, info: this.projectInfo, source: source });
  };

  if (!customElements.get('hola-shell')) customElements.define('hola-shell', HolaShell);
  // loaded with a plain <script> in <head> (parser still running) or
  // asynchronously by a loader (maybe after DOMContentLoaded)
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', readyWithoutShell);
  else readyWithoutShell();

  var HolaUI = Object.assign({}, pure, {
    platform: platform,
    services: config.services || SERVICES,
    ready: function () { return readyPromise; },
    loginURL: loginURL,
    logoutURL: logoutURL,
    login: login,
    serviceURL: serviceURL,
    theme: {
      get: themePreference,
      resolved: resolvedTheme,
      set: setThemePreference,
    },
  });
  global.HolaUI = HolaUI;
  return HolaUI;
});
