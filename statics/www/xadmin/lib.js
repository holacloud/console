/* Pure functions of /xadmin/ (no DOM): formats, units of the limits and what
 * needs attention. Loaded by index.html and by tests/xadmin_test.cjs. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.XaLib = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const LOCALE = 'es-ES';
  const num = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 2 });
  const pct = new Intl.NumberFormat(LOCALE, { style: 'percent', maximumFractionDigits: 0 });
  const dateFmt = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium', timeStyle: 'short' });
  const dayFmt = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium' });

  // enforced limits: label, how an input shows them and the text of a value
  const LIMITS = {
    'run.max_containers': { label: 'Aplicaciones activas', main: true },
    'run.max_total_cpu_millicores': { label: 'CPU total', main: true },
    'run.max_total_memory_mib': { label: 'Memoria total', main: true },
    'run.max_cpu_millicores_per_container': { label: 'CPU por aplicación', main: true },
    'run.max_memory_mib_per_container': { label: 'Memoria por aplicación', main: true },
    'run.max_image_bytes_per_container': { label: 'Imágenes por aplicación', main: true, hint: 'Si la aplicación tiene una cuota de imágenes propia menor, manda esa.' },
    'run.max_volumes_per_container': { label: 'Volúmenes por aplicación' },
    'run.max_volume_bytes_per_volume': { label: 'Tamaño de cada volumen' },
    'run.max_config_files_per_container': { label: 'Archivos de configuración por aplicación' },
    'run.max_config_file_bytes': { label: 'Tamaño de cada archivo de configuración', input: 'MiB' },
    'run.max_env_vars_per_container': { label: 'Variables de entorno por aplicación' },
    'run.max_startup_timeout_seconds': { label: 'Tiempo de arranque' },
    'run.allowed_backup_schedules': { label: 'Frecuencias de copia de seguridad' },
    'run.max_backups_keep': { label: 'Copias de seguridad conservadas' },
    'kvnode.max_storage_bytes': { label: 'Datos de clave-valor', main: true, input: 'MB' },
    'kvnode.max_collections': { label: 'Colecciones de clave-valor', main: true },
  };
  const SCHEDULES = { off: 'sin copias', hourly: 'cada hora', daily: 'diaria', weekly: 'semanal', monthly: 'mensual' };

  function limitLabel(key) { return (LIMITS[key] && LIMITS[key].label) || key; }

  function date(s) {
    if (!s) return '—';
    const d = new Date(s > 1e15 ? s / 1e6 : s); // moves have nanoseconds
    return isNaN(d) ? '—' : dateFmt.format(d);
  }
  function day(s) {
    const d = new Date(s);
    return !s || isNaN(d) ? '—' : dayFmt.format(d);
  }

  // Bytes of a limit or a quota: the catalog uses decimal units (1 GB = 10^9)
  // except whole MiB (config files).
  function limitBytes(n) {
    if (n >= 1048576 && n % 1048576 === 0) return n % 1073741824 === 0 ? num.format(n / 1073741824) + ' GiB' : num.format(n / 1048576) + ' MiB';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let i = 0;
    while (n >= 1000 && i < units.length - 1) { n /= 1000; i++; }
    return num.format(n) + ' ' + units[i];
  }

  // value of a limit in words; null is "no limit"
  function limitText(value, unit) {
    if (value === null || value === undefined) return 'Sin límite';
    if (unit === 'list') return value.length ? value.map((v) => SCHEDULES[v] || String(v)).join(', ') : 'ninguna';
    switch (unit) {
      case 'millicores': return num.format(value / 1000) + (value === 1000 ? ' núcleo' : ' núcleos');
      case 'MiB': return value >= 1024 ? num.format(value / 1024) + ' GiB' : num.format(value) + ' MiB';
      case 'bytes': return limitBytes(value);
      case 's': return num.format(value) + ' s';
    }
    return num.format(value);
  }

  // unit of the inputs: {unit, factor} (input value × factor = limit value)
  function inputUnit(key, unit) {
    switch (unit) {
      case 'millicores': return { unit: 'núcleos', factor: 1000, step: 0.25 };
      case 'bytes': if (LIMITS[key] && LIMITS[key].input === 'MB') return { unit: 'MB', factor: 1e6, step: 10 };
        return LIMITS[key] && LIMITS[key].input === 'MiB' ? { unit: 'MiB', factor: 1048576, step: 1 } : { unit: 'GB', factor: 1e9, step: 1 };
      case 'MiB': return { unit: 'MiB', factor: 1, step: 256 };
      case 's': return { unit: 's', factor: 1, step: 60 };
    }
    return { unit: '', factor: 1, step: 1 };
  }
  // number typed by a person ("0,5" or "0.5") -> limit value; NaN if invalid
  function parseInput(text, key, unit) {
    const s = String(text === null || text === undefined ? '' : text).trim().replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    const v = Math.round(Number(s) * inputUnit(key, unit).factor);
    return v >= 1 ? v : NaN;
  }
  function toInput(value, key, unit) {
    if (value === null || value === undefined) return '';
    return String(Math.round((value / inputUnit(key, unit).factor) * 1000) / 1000).replace('.', ',');
  }

  // is `value` more generous than the plan? (as plans.Raise in glue2)
  function isAbove(plan, value) {
    if (plan === null || plan === undefined) return false;
    if (value === null) return true;
    if (Array.isArray(plan)) return value.some((v) => !plan.includes(v));
    return value > plan;
  }

  // limit in force with an override over the plan (plans.applyOverrides in
  // glue2): the more generous of both. undefined override = none.
  function generous(plan, override) {
    if (plan === undefined) plan = null;
    if (override === undefined || !isAbove(plan, override)) return plan;
    if (Array.isArray(plan) && Array.isArray(override)) return plan.concat(override.filter((v) => !plan.includes(v)));
    return override;
  }
  function sameValue(a, b) {
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v) => b.includes(v));
    return a === b;
  }

  // "1 -> 5" of the audit log ("unlimited", "off daily") -> [from, to] in words
  function auditChange(text, unit) {
    const words = (s) => {
      s = s.trim();
      if (s === 'unlimited') return limitText(null);
      if (unit === 'list') return limitText(s.split(' ').filter(Boolean), 'list');
      return /^\d+$/.test(s) ? limitText(Number(s), unit) : s;
    };
    return String(text).split(' -> ').map(words).join(' → ');
  }

  // What a plan would change: rows [{key, unit, limit, used, override}] ->
  // {changes: [{key, unit, from, to}], over: [key], raised}
  function planEffects(rows, limits) {
    const out = { changes: [], over: [], raised: false };
    for (const r of rows) {
      const override = r.override && !r.override.expired ? r.override.value : undefined;
      const to = generous(limits[r.key], override);
      if (override !== undefined && isAbove(limits[r.key], override)) out.raised = true;
      if (!sameValue(r.limit, to)) out.changes.push({ key: r.key, unit: r.unit, from: r.limit, to });
      if (typeof r.used === 'number' && typeof to === 'number' && r.used > to) out.over.push(r.key);
    }
    return out;
  }

  // "<project id>/app" of run -> "app"
  function shortResource(name) { return String(name || '').replace(/^project-[0-9a-f-]{36}\//, ''); }

  // used / limit, 0-1 (null: not comparable)
  function ratio(used, limit) {
    if (typeof used !== 'number' || typeof limit !== 'number') return null;
    if (limit === 0) return used > 0 ? 1 : 0;
    return Math.min(1, used / limit);
  }

  // Raises that would change nothing because another limit still blocks:
  // an app bigger than the total of the account, or more apps with no CPU or
  // memory left for them. values: key -> limit in force after the change;
  // used: key -> consumption (null: unknown).
  function uselessRaises(values, used) {
    const out = [];
    for (const [app, total] of [['run.max_cpu_millicores_per_container', 'run.max_total_cpu_millicores'], ['run.max_memory_mib_per_container', 'run.max_total_memory_mib']]) {
      const a = values[app], t = values[total];
      if (typeof t !== 'number') continue;
      if (a === null || a === undefined || a > t) out.push({ app, total });
      if (used && typeof used[total] === 'number' && used[total] >= t) out.push({ app: 'run.max_containers', total });
    }
    return out;
  }

  const DAY = 86400000;
  const ORDER = { danger: 0, warning: 1, info: 2 };

  /* What needs attention, most serious first. Each source is
   * {data, error}: a source that failed is an item itself, so an empty list
   * always means that everything was checked.
   *   {level, kind, ...data for the text} */
  // --- portal: what an entry of /v1/admin/portal needs from an admin
  function portalGroup(e) {
    if (e.status === 'pending') return e.enabled ? 'review' : 'withdrawn';
    if (e.status === 'approved') return e.changed || Object.keys(e.reports || {}).length ? 'review' : e.enabled ? 'published' : 'withdrawn';
    return 'withdrawn';
  }
  function portalActions(e) {
    if (e.status === 'pending') return ['approve', 'reject'];
    if (e.status !== 'approved') return ['approve'];
    const out = [];
    if (e.changed || Object.keys(e.reports || {}).length) out.push('review');
    if (e.visible || e.featured_at) out.push(e.featured_at ? 'unfeature' : 'feature');
    return out.concat('hide');
  }
  function portalAttention(slot) {
    if (slot.error) return [{ error: slot.error }];
    const items = (slot.data && slot.data.items) || [], out = [];
    const add = (level, kind, list) => { if (list.length) out.push({ level, kind, n: list.length }); };
    add('warning', 'reported', items.filter((e) => Object.keys(e.reports || {}).length));
    add('info', 'pending', items.filter((e) => e.status === 'pending' && e.enabled));
    add('info', 'changed', items.filter((e) => e.status === 'approved' && e.changed));
    return out;
  }

  function attention(src, now) {
    const out = [];
    const failed = (kind, s) => { if (s.error) out.push({ level: 'warning', kind: 'unchecked', source: kind, error: s.error }); };
    failed('health', src.health); failed('limits', src.limits); failed('outliers', src.outliers); failed('overview', src.overview);
    if (src.backups) {
      failed('backups', src.backups);
      for (const b of (src.backups.data && src.backups.data.items) || []) {
        if (b.status !== 'ok') out.push({ level: 'danger', kind: 'backup', backup: b });
      }
    }

    const health = src.health.data;
    if (health) {
      if (health.glue) {
        for (const name of Object.keys(health.glue.checks || {}).sort()) {
          const c = health.glue.checks[name];
          if (!c.ok) out.push({ level: 'danger', kind: 'glue', check: name, detail: c.detail || '' });
        }
      }
      for (const s of health.services || []) {
        if (s.status !== 'up') out.push({ level: 'danger', kind: 'service', service: s.id, node: s.node || '', project: s.project, detail: s.error || 'HTTP ' + s.http_status });
      }
    }
    const limits = src.limits.data;
    if (limits) {
      for (const s of limits.sources || []) {
        if (s.status !== 'ok') out.push({ level: 'warning', kind: 'source', service: s.service, node: s.node || '', detail: s.error || s.status });
      }
      if (limits.quotas_error) out.push({ level: 'warning', kind: 'unchecked', source: 'quotas', error: limits.quotas_error });
      for (const l of limits.leftovers || []) {
        out.push({ level: 'warning', kind: 'leftover', project: l.id, name: l.name || l.id, state: l.state, active: l.active, service: l.service });
      }
      // What the account uses as a whole is the same for all its projects on
      // a plan: one item for all of them (a raise is of one project only).
      const groups = new Map();
      const add = (level, kind, p, rows, shared) => {
        if (!rows.length) return;
        const alone = !shared || !p.account || !p.account.id || rows.some((r) => r.override);
        const key = [kind, level].concat(alone ? ['', p.id, shared] : [p.account.id, p.plan && p.plan.id]).join('|');
        const project = { id: p.id, name: p.name || p.id };
        const item = groups.get(key);
        if (item) {
          item.projects.push(project);
          item.rows = item.rows.concat(rows.filter((r) => !item.rows.some((x) => x.key === r.key)));
          return;
        }
        const fresh = { level, kind, rows, account: p.account, projects: [project], project: p.id, name: project.name };
        groups.set(key, fresh);
        out.push(fresh);
      };
      for (const p of limits.projects || []) {
        for (const shared of [true, false]) {
          const mine = p.limits.filter((l) => (l.scope === 'account') === shared);
          const of = (level) => mine.filter((l) => l.level === level);
          add('warning', 'over', p, of('over'), shared);
          add('info', 'near', p, of('full').concat(of('near')), shared);
        }
        const quotas = p.quotas || [];
        add(quotas.some((q) => q.level === 'over') ? 'warning' : 'info', 'quota', p, quotas, true);
      }
    }
    if (src.outliers.data) {
      for (const s of src.outliers.data.spikes || []) {
        out.push({ level: 'info', kind: 'spike', project: s.project.id, name: s.project.name || s.project.id, system: !!s.system, spike: s });
      }
    }
    if (src.overview.data) {
      for (const w of src.overview.data.warnings || []) out.push({ level: 'warning', kind: 'unchecked', source: w, error: '' });
      for (const r of src.overview.data.raised || []) {
        if (r.expires && isAbove(r.plan, r.value) && new Date(r.expires) - now < 7 * DAY) out.push({ level: 'info', kind: 'expiring', project: r.project, name: r.name || r.project, raised: r });
      }
    }
    return out.map((v, i) => [v, i]).sort((a, b) => ORDER[a[0].level] - ORDER[b[0].level] || a[1] - b[1]).map((x) => x[0]);
  }

  // #/projects/<id>?q=... -> {parts, query}
  function parseHash(hash) {
    const raw = String(hash || '').replace(/^#\/?/, '');
    const i = raw.indexOf('?');
    const decode = (s) => { try { return decodeURIComponent(s); } catch (e) { return s; } };
    const parts = (i < 0 ? raw : raw.slice(0, i)).split('/').filter(Boolean).map(decode);
    return { parts, query: Object.fromEntries(new URLSearchParams(i < 0 ? '' : raw.slice(i + 1))) };
  }
  // hash with only the filters that are not the default
  // a record of the internal store as text; hidden values say so
  function recordText(value, hidden) {
    return JSON.stringify(value, (k, v) => (v && typeof v === 'object' && v.$hidden === true ? hidden : v), 2);
  }
  function buildHash(path, query) {
    const q = new URLSearchParams();
    for (const k of Object.keys(query || {})) if (query[k]) q.set(k, query[k]);
    const s = q.toString();
    return '#/' + path + (s ? '?' + s : '');
  }

  // only absolute http(s) links
  function safeURL(url) { return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : ''; }
  // link to a host of a project, on the scheme and port of this console
  function hostURL(host, loc) {
    return /^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/i.test(host) ? loc.protocol + '//' + host + (loc.port ? ':' + loc.port : '') + '/' : '';
  }

  // The apps of a suspended, deleted or resumed project (AppsResult of Glue), as the
  // texts actions.apps.* to show. Nothing to say without Run, or when an old
  // Run had nothing to start.
  function appsParts(apps, suspending) {
    if (!apps) return [];
    if (apps.status === 'unsupported') return suspending ? [{ key: 'unsupported' }] : [];
    if (apps.status !== 'ok') return [{ key: 'error', error: apps.error }];
    const parts = [
      { key: suspending ? 'stopped' : 'started', n: suspending ? apps.stopped : apps.started },
      { key: suspending ? 'stopping' : 'starting', n: apps.pending },
      { key: suspending ? 'notStopped' : 'notStarted', n: apps.failed },
    ].filter((p) => p.n > 0);
    return parts.length ? parts : [{ key: suspending ? 'noneStopped' : 'noneStarted' }];
  }
  // whether an action on a project stops its apps (or else starts them)
  function stopsApps(op) { return !['resume', 'restart', 'restore'].includes(op); }
  // kind of the notice: a warning when the apps are not as the action says
  function appsLevel(apps, suspending) {
    return appsParts(apps, suspending).some((p) => ['unsupported', 'error', 'notStopped', 'notStarted'].includes(p.key)) ? 'warning' : 'ok';
  }

  // name of a country by its code (ISO 3166)
  const countries = new Intl.DisplayNames(LOCALE, { type: 'region' });
  function countryName(code) {
    try { return countries.of(code) || code; } catch (e) { return code; }
  }

  return { countryName, stopsApps, appsParts, appsLevel, LIMITS, SCHEDULES, limitLabel, limitText, limitBytes, inputUnit, parseInput, toInput, isAbove, generous, sameValue, auditChange, planEffects, shortResource, ratio, uselessRaises, attention, portalGroup, portalActions, portalAttention, recordText, parseHash, buildHash, safeURL, hostURL, date, day,
    number: (n) => num.format(n), percent: (n) => pct.format(n) };
});
