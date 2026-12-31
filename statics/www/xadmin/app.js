/* /xadmin/: administration of the platform. Everything here is checked again
 * by Glue (/v1/admin/, platform admins only): this page is only the view.
 * Every text from the API is rendered by Vue as text, never as HTML. */
(function () {
  'use strict';
  const { t, tn } = XaTexts;
  const L = XaLib;
  const enc = encodeURIComponent;

  // --- API: same origin (Glue serves /v1/admin/ on the console host) -------
  class HTTPError extends Error {
    constructor(status, body) {
      super('HTTP ' + status);
      this.status = status;
      const e = (body && body.error) || {};
      this.code = e.code || '';
      this.detail = e.message || '';
    }
  }
  function call(method, path, body) {
    const opts = { method, credentials: 'same-origin', cache: 'no-store', headers: { Accept: 'application/json' } };
    if (body) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return fetch('/v1/admin' + path, opts).then((resp) => resp.json().catch(() => null).then((data) => {
      if (!resp.ok) throw new HTTPError(resp.status, data);
      if (data === null) throw new HTTPError(resp.status, { error: { message: t('errors.noDetail') } });
      return data;
    }));
  }
  function errorText(err) {
    if (!(err instanceof HTTPError)) return t('errors.network');
    if (err.status === 404 && /unknown admin endpoint/.test(err.detail)) return t('errors.not_supported');
    if (err.code === 'project_not_empty' || err.code === 'service_unavailable') { // "...: files, queues"
      const list = (err.detail.split(': ')[1] || '').split(', ').filter(Boolean).map(service).join(', ');
      return t('errors.' + err.code) + (list ? ' (' + list + ')' : '');
    }
    return t.maybe('errors.' + err.code) || t('errors.http', { status: err.status, message: err.detail || err.code || t('errors.noDetail') });
  }
  // the session is gone or no longer belongs to an admin
  function accessLost(err) {
    if (!(err instanceof HTTPError)) return '';
    if (err.status === 401) return 'signedout';
    return err.status === 403 && err.code === 'admin_required' ? 'forbidden' : '';
  }

  // services by project id of the platform and by name in the contracts
  const SERVICES = { lambda: 'Lambdas', lambdas: 'Lambdas', instantlogs: 'Logs', queues: 'Colas', kv: 'KV', kvnode: 'KV', console: 'Consola', config: 'Config', scheduler: 'Scheduler' };
  const service = (id) => SERVICES[id] || HcUsage.service(id);

  const slot = () => ({ data: null, error: '', missing: false, loading: false, seq: 0 });
  const SECTIONS = [
    { id: 'overview', href: '#/' }, { id: 'projects', href: '#/projects' }, { id: 'users', href: '#/users' },
    { id: 'portal', href: '#/portal' }, { id: 'plans', href: '#/plans' }, { id: 'usage', href: '#/usage' }, { id: 'audit', href: '#/audit' }, { id: 'store', href: '#/store' },
  ];
  const AUDIT_ACTIONS = ['portal.approve', 'portal.reject', 'portal.hide', 'portal.review', 'portal.feature', 'portal.unfeature', 'project.plan', 'project.limits', 'project.suspend', 'project.resume', 'project.delete', 'project.restore', 'project.purge', 'project.node', 'project.move', 'project.move_cancel', 'project.moved', 'node.new_projects', 'user.plan', 'user.ban', 'user.unban', 'project.view', 'project.resources.view', 'user.view', 'usage.view', 'control_plane.view'];
  const PROJECT_STATES = {
    '': { deleted: 'exclude', system: 'exclude' }, suspended: { deleted: 'exclude', suspended: 'only' },
    deleted: { deleted: 'only' }, system: { system: 'only' }, all: {},
  };
  const USER_STATES = { '': {}, active: { banned: 'exclude' }, banned: { banned: 'only' } };
  // columns of the usage tables (storage: the gauges summed)
  const USAGE_COLUMNS = ['requests', 'egress_bytes', 'invocations', 'vcpu_seconds', 'storage'];
  const USAGE_UNITS = { requests: 'count', egress_bytes: 'bytes', invocations: 'count', vcpu_seconds: 's', storage: 'bytes' };
  const PAGE = 50;

  function parseRoute() {
    const { parts, query } = L.parseHash(location.hash);
    const [a, b, c] = parts;
    const r = { q: query, id: '', scope: '' };
    switch (a) {
      case 'projects': return Object.assign(r, b ? { name: 'project', id: b } : { name: 'projects' });
      case 'users': return Object.assign(r, b ? { name: 'user', id: b } : { name: 'users' });
      case 'plans': case 'search': case 'portal': return Object.assign(r, { name: a });
      case 'audit': return Object.assign(r, { name: a, id: b || '' });
      case 'store': return Object.assign(r, { name: a, scope: b || '', id: c || '' });
      case 'usage': return Object.assign(r, { name: a }, (b === 'project' || b === 'user') && c ? { scope: b, id: c } : {});
    }
    return Object.assign(r, { name: 'overview' });
  }

  // helpers of every template
  const common = {
    t, tn, enc,
    number: L.number, percent: L.percent, date: L.date, day: L.day, safe: L.safeURL,
    limitLabel: L.limitLabel, limitText: L.limitText,
    hash: L.buildHash,
    bytes: HcUsage.bytes,
    service, meter: HcUsage.label, usageText: HcUsage.format,
    person(o) { return (o && (o.nick || o.id)) || '—'; },
    go(event, href) { // click on a row, unless it was on a link or a selection
      if (event.target.closest('a, button') || String(getSelection())) return;
      if (event.ctrlKey || event.metaKey) window.open(href, '_blank', 'noopener'); else location.hash = href;
    },
  };

  const components = {
    // loading and error of a slot (the data is painted by the page)
    'xa-load': {
      props: { of: Object, missing: String }, emits: ['retry'], methods: { t },
      template: `
        <div v-if="of.loading && !of.data" class="hola-loading" role="status"><span class="hola-spinner">{{ t('common.loading') }}</span></div>
        <div v-else-if="of.missing && missing" class="hola-empty"><p class="hola-empty__title">{{ missing }}</p></div>
        <div v-else-if="of.error" class="hola-alert hola-alert--danger" role="alert" style="margin-bottom: var(--hola-space-4);">
          <p>{{ of.error }}</p><p><button class="hola-btn hola-btn--sm" type="button" :disabled="of.loading" @click="$emit('retry')">{{ t('common.retry') }}</button></p>
        </div>`,
    },
    'project-table': {
      props: { items: Array }, methods: Object.assign({ tn }, common),
      template: `
        <div class="hola-table-wrap"><table class="hola-table">
          <thead><tr>
            <th scope="col">{{ t('common.project') }}</th><th scope="col">{{ t('common.plan') }}</th>
            <th scope="col" class="xa-hide-sm">{{ t('projects.owners') }}</th><th scope="col" class="xa-hide-sm">{{ t('projects.hosts') }}</th>
            <th scope="col" class="is-num xa-hide-sm">{{ t('projects.apiKeys') }}</th><th scope="col" class="xa-hide-sm">{{ t('common.created') }}</th>
          </tr></thead>
          <tbody>
            <tr v-for="p in items" :key="p.id" style="cursor: pointer;" @click="go($event, hash('projects/' + enc(p.id)))">
              <td><div class="hola-row"><a :href="hash('projects/' + enc(p.id))">{{ p.name || p.id }}</a>
                  <span v-if="p.deleted" class="hola-badge hola-badge--danger">{{ t('projects.isDeleted') }}</span>
                  <span v-if="p.suspended" class="hola-badge hola-badge--warning">{{ t('projects.isSuspended') }}</span>
                  <span v-if="p.system" class="hola-badge hola-badge--info">{{ t('common.system') }}</span></div>
                <div class="hola-mono hola-small hola-muted hola-truncate xa-hide-sm">{{ p.id }}</div></td>
              <td><span v-if="p.plan && !p.system && !p.deleted">{{ p.plan.name }}</span><span v-else>—</span>
                <div v-if="p.raised_limits" class="hola-small hola-muted">{{ tn('projects.raised', p.raised_limits) }}</div></td>
              <td class="xa-hide-sm"><span class="xa-chips"><a v-for="o in p.owners" :key="o.id" class="hola-badge" :href="hash('users/' + enc(o.id))">{{ person(o) }}</a></span></td>
              <td class="hola-small xa-hide-sm">{{ p.hosts[0] || '—' }}<span v-if="p.hosts.length > 1" class="hola-muted" :title="p.hosts.join('\\n')"> +{{ p.hosts.length - 1 }}</span></td>
              <td class="is-num xa-hide-sm">{{ p.api_keys }}</td>
              <td class="xa-nowrap xa-hide-sm">{{ day(p.created) }}</td>
            </tr>
            <tr v-if="!items.length"><td colspan="6" class="xa-empty">{{ t('projects.none') }}</td></tr>
          </tbody></table></div>`,
    },
    'user-table': {
      props: { items: Array }, methods: common,
      template: `
        <div class="hola-table-wrap"><table class="hola-table">
          <thead><tr>
            <th scope="col">{{ t('common.user') }}</th><th scope="col">{{ t('common.plan') }}</th><th scope="col" class="is-num">{{ t('users.projects') }}</th>
            <th scope="col" class="xa-hide-sm">{{ t('common.created') }}</th><th scope="col" class="xa-hide-sm">{{ t('users.lastLogin') }}</th>
          </tr></thead>
          <tbody>
            <tr v-for="u in items" :key="u.id" style="cursor: pointer;" @click="go($event, hash('users/' + enc(u.id)))">
              <td><div class="xa-user">
                  <img v-if="safe(u.picture)" class="xa-avatar xa-hide-sm" :src="safe(u.picture)" alt="" referrerpolicy="no-referrer" loading="lazy" /><span v-else class="xa-avatar xa-hide-sm" aria-hidden="true"></span>
                  <div style="min-width: 0;"><div class="hola-row"><a :href="hash('users/' + enc(u.id))">{{ u.nick || u.id }}</a>
                    <span v-if="u.platform_admin" class="hola-badge hola-badge--primary">{{ t('users.admin') }}</span>
                    <span v-if="u.banned" class="hola-badge hola-badge--danger">{{ t('users.isBanned') }}</span>
                    <span v-if="!u.registered" class="hola-badge" :title="t('users.unregisteredHint')">{{ t('users.unregistered') }}</span></div>
                    <div class="hola-mono hola-small hola-muted hola-truncate xa-hide-sm">{{ u.id }}</div></div></div></td>
              <td>{{ u.plan ? u.plan.name : '—' }}</td><td class="is-num">{{ u.projects }}</td>
              <td class="xa-nowrap xa-hide-sm">{{ day(u.created) }}</td><td class="xa-nowrap xa-hide-sm">{{ date(u.last_login) }}</td>
            </tr>
            <tr v-if="!items.length"><td colspan="5" class="xa-empty">{{ t('users.none') }}</td></tr>
          </tbody></table></div>`,
    },
    'limits-table': {
      props: { rows: Array, editable: Boolean }, emits: ['raise', 'reset'],
      computed: {
        groups() {
          return [{ id: 'account', title: t('plan.perAccount') }, { id: 'app', title: t('plan.perApp') }, { id: 'project', title: t('plan.perProject') }]
            .map((g) => Object.assign(g, { rows: this.rows.filter((r) => r.scope === g.id) })).filter((g) => g.rows.length);
        },
      },
      methods: Object.assign({
        ratio: L.ratio, shortResource: L.shortResource,
        // raised and with effect: the plan may give more by now
        raised(r) { return !!r.override && !r.override.expired && L.isAbove(r.plan, r.override.value); },
      }, common),
      template: `
        <div class="hola-table-wrap"><table class="hola-table hola-table--compact xa-blocks">
          <thead><tr><th scope="col">{{ t('plan.limit') }}</th><th scope="col">{{ t('plan.used') }}</th><th scope="col">{{ t('plan.inForce') }}</th><th v-if="editable" scope="col"></th></tr></thead>
          <tbody><template v-for="g in groups" :key="g.id">
            <tr class="xa-group"><td :colspan="editable ? 4 : 3">{{ g.title }}</td></tr>
            <tr v-for="r in g.rows" :key="r.key">
              <td><strong>{{ limitLabel(r.key) }}</strong></td>
              <td :data-label="t('plan.used')">
                <span v-if="r.used === null || r.used === undefined" class="hola-muted">{{ t('plan.unknown') }}</span>
                <template v-else>{{ limitText(r.used, r.unit) }}
                  <span v-if="r.level && r.level !== 'ok'" :class="['hola-badge', r.level === 'over' ? 'hola-badge--danger' : 'hola-badge--warning']">{{ t('plan.level.' + r.level) }}</span>
                  <div v-if="ratio(r.used, r.limit) !== null" :class="['xa-bar', 'xa-bar--' + r.level]" aria-hidden="true"><i :style="{ width: ratio(r.used, r.limit) * 100 + '%' }"></i></div>
                  <div v-if="r.own !== undefined && r.own !== null && r.own !== r.used" class="hola-small hola-muted">{{ t('plan.own', { n: limitText(r.own, r.unit) }) }}</div>
                  <div v-if="r.resource && r.used" class="hola-small hola-muted" :title="r.resource">{{ shortResource(r.resource) }}</div>
                </template></td>
              <td :data-label="t('plan.inForce')">{{ limitText(r.limit, r.unit) }}
                <template v-if="raised(r)">
                  <span class="hola-badge hola-badge--info">{{ t('plan.raised') }}</span>
                  <div class="hola-small hola-muted">{{ t('plan.planGives', { plan: limitText(r.plan, r.unit) }) }}. {{ r.override.expires ? t('overview.expires', { date: day(r.override.expires) }) : t('overview.never') }}.</div>
                  <div class="hola-small hola-muted">{{ person(r.override.by) }}, {{ day(r.override.at) }}: {{ r.override.reason }}</div>
                </template>
                <div v-else-if="r.override && !r.override.expired" class="hola-small hola-muted">{{ t('plan.noEffect', { value: limitText(r.override.value, r.unit) }) }}</div>
                <div v-else-if="r.override" class="hola-small hola-muted">{{ t('plan.expired', { date: day(r.override.expires) }) }}</div></td>
              <td v-if="editable" class="is-actions xa-nowrap">
                <button v-if="r.plan !== null" class="hola-btn hola-btn--ghost hola-btn--sm" type="button" :aria-label="(raised(r) ? t('plan.edit') : t('plan.raiseOne')) + ': ' + limitLabel(r.key)" @click="$emit('raise', r.key)">{{ raised(r) ? t('plan.edit') : t('plan.raiseOne') }}</button>
                <button v-if="r.override && !r.override.expired" class="hola-btn hola-btn--ghost hola-btn--sm" type="button" :aria-label="t('plan.reset') + ': ' + limitLabel(r.key)" @click="$emit('reset', r)">{{ t('plan.reset') }}</button></td>
            </tr></template>
          </tbody></table></div>`,
    },
    'quotas-table': {
      props: { rows: Array, account: Boolean },
      methods: Object.assign({
        label(key) { const [s, m] = key.split('/'); return service(s) + ', ' + HcUsage.label(m); },
        quota(r, v) {
          if (v === null || v === undefined) return L.limitText(null);
          const unit = r.unit || quotaUnit(r.key);
          return unit === 'bytes' ? L.limitBytes(v) : HcUsage.format(v, unit);
        },
        ratio: L.ratio,
      }, common),
      template: `
        <details class="xa-details"><summary>{{ t('plan.quotas') }}</summary>
          <p class="hola-hint">{{ t('plan.quotasHint') }}</p>
          <div class="hola-table-wrap"><table class="hola-table hola-table--compact xa-blocks">
            <thead><tr><th scope="col">{{ t('plan.quota') }}</th><th scope="col">{{ t('plan.quotaUsed') }}</th><th scope="col" v-if="!account">{{ t('plan.quotaOwn') }}</th><th scope="col">{{ t('plan.limit') }}</th></tr></thead>
            <tbody><tr v-for="r in rows" :key="r.key">
              <td><strong>{{ label(r.key) }}</strong></td>
              <td :data-label="t('plan.quotaUsed')"><template v-if="r.used !== null">{{ usageText(r.used, r.unit) }}
                <span v-if="r.level && r.level !== 'ok'" class="hola-badge hola-badge--warning">{{ t('plan.level.' + r.level) }}</span>
                <div v-if="ratio(r.used, r.quota) !== null" :class="['xa-bar', 'xa-bar--' + r.level]" aria-hidden="true"><i :style="{ width: ratio(r.used, r.quota) * 100 + '%' }"></i></div></template>
                <span v-else class="hola-muted">{{ t('plan.notMeasured') }}</span></td>
              <td v-if="!account" :data-label="t('plan.quotaOwn')">{{ r.own !== null ? usageText(r.own, r.unit) : '—' }}</td>
              <td :data-label="t('plan.limit')">{{ quota(r, r.quota) }}</td>
            </tr></tbody></table></div></details>`,
    },
  };
  // unit of a quota without consumption yet
  function quotaUnit(key) {
    const m = key.split('/')[1] || '';
    if (/_bytes$/.test(m)) return 'bytes';
    if (/_ms$/.test(m)) return 'ms';
    if (m === 'gib_seconds') return 'GiB*s';
    return /_seconds$/.test(m) ? 's' : 'count';
  }

  const app = Vue.createApp({
    data() {
      return {
        SECTIONS, AUDIT_ACTIONS, USAGE_COLUMNS, SCHEDULES: L.SCHEDULES, PREVIEW: 10, ATTENTION: 8,
        state: 'loading', // loading | signedout | forbidden | ready
        me: '', meName: '',
        route: parseRoute(),
        s: {
          overview: slot(), health: slot(), limits: slot(), outliers: slot(), catalog: slot(),
          projects: slot(), users: slot(), project: slot(), projectPlan: slot(), resources: slot(),
          user: slot(), userPlan: slot(), month: slot(), days: slot(), audit: slot(), portal: slot(), nodes: slot(), visitors: slot(), backups: slot(), store: slot(), records: slot(), record: slot(),
        },
        overviewAt: null, attentionAll: false, raisedAll: false,
        searchText: '', filterText: '', auditForm: { target: '', actor: '', action: '' }, auditMore: false, portalBusy: '',
        usageSort: 'requests', usageFilter: '',
        dialog: null, notice: null, timer: null,
      };
    },
    computed: {
      section() { return { project: 'projects', user: 'users' }[this.route.name] || this.route.name; },
      loginURL() { return window.HolaUI ? HolaUI.loginURL() : '/auth/login'; },
      project() { return this.s.project.data; },
      user() { return this.s.user.data; },
      list() { return this.route.name === 'users' ? this.s.users : this.s.projects; },
      stateOptions() {
        const o = (value, label) => ({ value, label });
        return this.route.name === 'users'
          ? [o('', t('common.all')), o('active', t('users.active')), o('banned', t('users.banned'))]
          : [o('', t('projects.live')), o('suspended', t('projects.suspended')), o('deleted', t('projects.deleted')), o('system', t('projects.system')), o('all', t('common.all'))];
      },

      // --- overview
      overviewLoading() { return ['overview', 'health', 'limits', 'outliers'].some((k) => this.s[k].loading); },
      // --- servers: nothing about them is shown while there is only one
      servers() { const d = this.s.nodes.data; return d && d.items.length > 1 ? d.items : []; },
      // --- where the visitors come from, and the server that suits them
      visitorsOn() { const d = this.s.visitors.data; return !!(d && d.enabled); },
      advised() { return this.visitorsOn && this.servers.length ? this.s.visitors.data.items.filter((x) => x.advice).sort((a, b) => (b.advice.ready - a.advice.ready) || (b.advice.saving_ms * b.visitors - a.advice.saving_ms * a.visitors)) : []; },
      projectVisitors() { return (this.visitorsOn && this.project && this.s.visitors.data.items.find((x) => x.id === this.project.id)) || null; },
      lostServers() { const d = this.s.nodes.data; return d ? Object.keys(d.unknown || {}).sort().map((id) => ({ id, n: d.unknown[id] })) : []; },
      planCounts() {
        const counts = (this.s.overview.data && this.s.overview.data.plans) || {};
        return Object.keys(counts).map((id) => ({ id, name: this.planName(id), count: counts[id] })).sort((a, b) => b.count - a.count);
      },
      attention() {
        const { health, limits, outliers, overview, backups } = this.s;
        return L.portalAttention(this.s.portal).map(portalRow).concat(L.attention({ health, limits, outliers, overview, backups }, Date.now()).map(attentionRow));
      },
      attentionShown() { return this.attentionAll ? this.attention : this.attention.slice(0, this.ATTENTION); },
      // --- portal
      portalURL() { const d = this.s.portal.data; return d ? L.hostURL(d.host, location) : null; },
      portalStates() {
        const items = (this.s.portal.data && this.s.portal.data.items) || [];
        return ['review', 'published', 'withdrawn', 'all'].map((id) => ({ id, n: items.filter((e) => id === 'all' || L.portalGroup(e) === id).length }));
      },
      portalState() { return ['published', 'withdrawn', 'all'].includes(this.route.q.state) ? this.route.q.state : 'review'; },
      portalItems() { return this.s.portal.data.items.filter((e) => this.portalState === 'all' || L.portalGroup(e) === this.portalState); },

      raisedLimits() { return this.s.overview.data.raised.filter((r) => L.isAbove(r.plan, r.value)); },
      raisedShown() { const r = this.raisedLimits; return this.raisedAll ? r : r.slice(0, this.ATTENTION); },

      // --- plan and limits of the project or the account in the page
      projectLimits() {
        const d = this.s.limits.data; // shared with the overview and the users
        return (this.route.name === 'project' && d && d.scope === 'project' && d.projects.find((p) => p.id === this.route.id)) || null;
      },
      accountLimits() { const d = this.s.limits.data; return this.route.name === 'user' && d && d.scope === 'user' ? d.projects : null; },
      hasOver() { return this.projectLimits.limits.some((r) => r.level === 'over'); },
      limitSourceErrors() {
        return ((this.s.limits.data && this.s.limits.data.sources) || []).filter((x) => x.status !== 'ok')
          .map((x) => t('plan.noConsumption', { detail: service(x.service) + (x.node ? ' (' + x.node + ')' : '') + ': ' + (x.status === 'unsupported' ? t('resources.unsupported') : x.error || x.status) }));
      },
      assignment() {
        const d = this.route.name === 'project' ? this.s.projectPlan.data : this.s.userPlan.data;
        if (!d) return null;
        if (this.route.name === 'user') return d.source === 'account' ? d.assignment : null;
        return { project: d.project_assignment, account: d.account_assignment }[d.effective.source] || null;
      },
      planSource() {
        const e = this.s.projectPlan.data.effective;
        return t('plan.source.' + e.source, { account: this.ownerNick(e.account) });
      },
      // the limits of the account plan, with the consumption of the account
      accountRows() {
        const c = this.s.catalog.data, plan = this.s.userPlan.data, d = this.accountLimits;
        const p = c && plan && c.plans.find((x) => x.id === plan.plan.id);
        if (!p || !c.enforced) return [];
        const any = d && d.find((x) => !x.system);
        return c.enforced.filter((i) => i.scope === 'account').map((i) => {
          const r = any && any.limits.find((x) => x.key === i.key);
          const limit = p.limits[i.key] === undefined ? null : p.limits[i.key];
          const used = r ? r.used : d ? 0 : null;
          const ratio = L.ratio(used, limit);
          const level = ratio === null || this.allOwnPlan ? '' : used > limit ? 'over' : ratio === 1 && used ? 'full' : ratio >= 0.8 ? 'near' : 'ok';
          return { key: i.key, scope: i.scope, unit: i.unit, plan: limit, limit, used, level };
        });
      },
      allOwnPlan() {
        const live = this.s.userPlan.data.projects.filter((p) => !p.deleted);
        return live.length > 0 && live.every((p) => p.source === 'project');
      },
      accountQuotas() {
        const p = (this.accountLimits || []).find((x) => x.source !== 'project' && x.quotas);
        return p ? p.quotas : [];
      },
      userProjects() {
        const plans = {};
        for (const p of (this.s.userPlan.data && this.s.userPlan.data.projects) || []) plans[p.id] = p.plan;
        return this.user.owned_projects.map((p) => Object.assign({}, p, { plan: p.plan || plans[p.id] }));
      },
      services() { return (this.s.resources.data && this.s.resources.data.services) || []; },
      runActive() {
        const r = this.projectLimits && this.projectLimits.limits.find((x) => x.key === 'run.max_containers');
        return this.runApps ? this.runApps.active : (r && r.own) || 0;
      },
      deletion() { return this.project.deletion || { state: 'restorable', by: {} }; },
      runApps() { return this.projectLimits && this.projectLimits.apps; },
      configLists() {
        return [{ id: 'config', title: t('config.title'), none: t('config.none'), items: this.project.config },
          { id: 'secrets', title: t('config.secrets'), none: t('config.noSecrets'), items: this.project.secrets }];
      },

      // --- plans
      planGroups() {
        const c = this.s.catalog.data;
        const enforced = c.enforced || [];
        const known = new Set(enforced.map((i) => i.key));
        const keys = (field) => [...new Set(c.plans.flatMap((p) => Object.keys(p[field] || {})))].sort();
        const text = (v) => (v === undefined ? '—' : typeof v === 'boolean' ? t(v ? 'common.yes' : 'common.no') : typeof v === 'string' ? v : Array.isArray(v) ? v.join(', ') || '—' : L.limitText(v, 'count'));
        return [
          { title: t('plans.enforced'), rows: enforced.map((i) => ({ key: i.key, label: L.limitLabel(i.key), values: c.plans.map((p) => L.limitText(p.limits[i.key], i.unit)) })) },
          { title: t('plans.quotas'), rows: keys('quotas').map((k) => ({ key: k, label: service(k.split('/')[0]) + ', ' + HcUsage.label(k.split('/')[1]),
            values: c.plans.map((p) => { const v = p.quotas[k], u = quotaUnit(k); return typeof v !== 'number' ? L.limitText(null) : u === 'bytes' ? L.limitBytes(v) : HcUsage.format(v, u); }) })) },
          { title: t('plans.others'), rows: keys('limits').filter((k) => !known.has(k)).map((k) => ({ key: k, label: k, values: c.plans.map((p) => text(p.limits[k])) })) },
        ].filter((g) => g.rows.length);
      },

      // --- usage
      month() { return this.s.month.data; },
      usageBack() { const n = parseInt(this.route.q.back, 10); return n > 0 && n < 12 ? n : 0; },
      usageMonths() { return Array.from({ length: 12 }, (x, back) => ({ back, name: HcUsage.monthName(HcUsage.monthStart(back)) })); },
      usageName() {
        const m = this.month;
        if (m && this.route.scope === 'project' && m.projects.length) return m.projects[0].name || this.route.id;
        if (m && this.route.scope === 'user' && m.user) return m.user.nick || this.route.id;
        return this.route.id;
      },
      usageRows() {
        const sums = {};
        for (const l of this.month.lines || []) {
          const sum = sums[l.project_id] || (sums[l.project_id] = {});
          const col = l.gauge && /_bytes$/.test(l.meter) && l.unit === 'bytes' ? 'storage' : l.meter;
          sum[col] = (sum[col] || 0) + (l.gauge && l.level ? l.level.last : l.quantity);
        }
        const q = this.usageFilter.trim().toLowerCase();
        return (this.month.projects || [])
          .filter((p) => !q || [p.id, p.name, p.account && p.account.nick].some((f) => String(f || '').toLowerCase().includes(q)))
          .map((project) => {
            const values = sums[project.id] || {}, text = {};
            for (const c of USAGE_COLUMNS) text[c] = values[c] ? HcUsage.format(values[c], USAGE_UNITS[c]) : '—';
            return { project, values, text };
          })
          .sort((a, b) => (b.values[this.usageSort] || 0) - (a.values[this.usageSort] || 0));
      },

      // --- dialogs
      confirmOK() {
        const d = this.dialog, typed = d.confirm.trim();
        return !d.typeName || (typed !== '' && (typed === d.name || typed === d.id));
      },
      planOptions() {
        const d = this.dialog;
        const plans = this.s.catalog.data.plans.filter((p) => !/^platform-/.test(p.id) || p.id === d.current).map((p) => ({ value: p.id, label: p.name }));
        const inherit = d.scope === 'project' && d.inheritSource === 'account' ? 'plan.dialog.inherit' : 'plan.dialog.inheritDefault';
        return [{ value: '', label: t(inherit, { plan: this.planName(d.inherit) }) }].concat(plans);
      },
      planEffects() {
        const d = this.dialog;
        const plan = this.s.catalog.data.plans.find((p) => p.id === (d.plan || d.inherit));
        return L.planEffects(d.rows, (plan && plan.limits) || {});
      },
      raiseGroups() {
        const rows = this.dialog.rows;
        const main = (r) => (L.LIMITS[r.key] && L.LIMITS[r.key].main) || r.key === this.dialog.focus;
        const more = rows.filter((r) => !main(r));
        return [
          { id: 'account', title: t('plan.raiseDialog.accountGroup'), hint: t('plan.raiseDialog.accountHint'), rows: rows.filter((r) => main(r) && r.scope === 'account') },
          { id: 'app', title: t('plan.raiseDialog.appGroup'), rows: rows.filter((r) => main(r) && r.scope === 'app') },
          { id: 'project', title: t('plan.raiseDialog.projectGroup'), rows: rows.filter((r) => main(r) && r.scope === 'project') },
          { id: 'more', title: t('plan.raiseDialog.more'), rows: more, open: more.some((r) => r.initial !== undefined) },
        ].filter((g) => g.rows.length);
      },
      tomorrow() { return isoDay(new Date(Date.now() + 86400000)); },
      // what the raise dialog would send, in words
      raisePlan() {
        const d = this.dialog;
        const out = { limits: {}, reset: [], lines: [], warnings: [], expires: '', badDate: false, invalid: false };
        const at = expiryDate(d);
        if (d.expiry !== 'never') {
          out.badDate = !at || at <= Date.now();
          if (!out.badDate) out.expires = new Date(at).toISOString().replace(/\.\d+Z$/, 'Z');
        }
        const until = out.expires ? t('plan.raiseDialog.until', { date: L.day(out.expires) }) : t('plan.raiseDialog.forever');
        const after = {};
        for (const r of d.rows) {
          after[r.key] = r.limit;
          if (this.raiseError(r)) { out.invalid = true; continue; }
          const v = rowValue(r);
          if (v === undefined) {
            if (r.initial === undefined) continue;
            out.reset.push(r.key);
            after[r.key] = r.plan;
            out.lines.push(L.limitLabel(r.key) + ': ' + L.limitText(r.limit, r.unit) + ' → ' + L.limitText(r.plan, r.unit) + ' (' + t('plan.raiseDialog.back') + ')');
            continue;
          }
          const same = r.initial !== undefined && L.sameValue(v, r.initial);
          if (same && !(r.key === d.focus && out.expires !== d.focusExpires)) continue;
          out.limits[r.key] = v;
          after[r.key] = L.generous(r.plan, v);
          out.lines.push(L.limitLabel(r.key) + ': ' + (same ? '' : L.limitText(r.limit, r.unit) + ' → ') + L.limitText(after[r.key], r.unit) + ', ' + until);
        }
        const used = Object.fromEntries(this.projectLimits.limits.map((r) => [r.key, r.used]));
        for (const u of L.uselessRaises(after, used)) {
          if (u.app in out.limits) out.warnings.push(t('plan.raiseDialog.useless', { app: L.limitLabel(u.app), total: L.limitLabel(u.total), value: L.limitText(after[u.total], u.total.endsWith('_mib') ? 'MiB' : 'millicores') }));
        }
        return out;
      },
    },
    mounted() {
      window.addEventListener('hashchange', () => {
        const page = (r) => r.name + '/' + r.scope + '/' + r.id;
        const before = page(this.route);
        this.route = parseRoute();
        if (page(this.route) !== before) {
          this.notice = null;
          window.scrollTo(0, 0);
        }
        this.load();
      });
      document.addEventListener('hola-user-change', (e) => this.applyUser(e.detail.user));
      const ready = window.HolaUI ? HolaUI.ready() : Promise.resolve({ user: null });
      ready.then((r) => this.applyUser(r && r.user)).catch(() => this.applyUser(null));
    },
    methods: Object.assign({}, common, {
      hostURL(h) { return L.hostURL(h, location); },
      // the main server has no name in the data of the services
      serverName(id) { const m = this.servers.find((n) => (id ? n.id === id : n.main)); return m ? m.id : id || ''; },
      serverOf(x) { return this.servers.length ? this.serverName(x.node) : ''; },
      planName(id) {
        const c = this.s.catalog.data;
        const p = c && c.plans.find((x) => x.id === id);
        return p ? p.name : id || '—';
      },
      nickOf(id, nicks) { return (nicks && nicks[id]) || id || '—'; },
      ownerNick(id) {
        const o = this.project && this.project.owners.find((x) => x.id === id);
        return (o && o.nick) || id || '—';
      },
      nanos(at) { return at ? new Date(at / 1e6) : null; },
      apps(n) { return tn('attention.apps', n); },
      range(l) { return { from: L.number(Math.min(l.offset + 1, l.total)), to: L.number(Math.min(l.offset + l.limit, l.total)), total: L.number(l.total) }; },
      headers(r) {
        return [r.headers_in.length && t('routers.in') + ': ' + r.headers_in.join(', '), r.headers_out.length && t('routers.out') + ': ' + r.headers_out.join(', ')].filter(Boolean).join(' · ') || '—';
      },
      totals(x) {
        const parts = Object.keys(x.totals || {}).filter((k) => x.totals[k]).map((k) => (k === 'bytes' ? HcUsage.bytes(x.totals[k]) : L.number(x.totals[k]) + ' ' + k));
        return parts.length ? parts.join(' · ') : t('resources.empty');
      },
      usageLabel(m) { return HcUsage.label(m === 'storage' ? 'storage_bytes' : m); },

      // --- audit
      auditAction(a) { return t.maybe('audit.actions.' + a) || a; },
      resultBadge(r) { return r === 'ok' ? 'hola-badge--success' : r === 'error' ? 'hola-badge--danger' : ''; },
      errorCode(code) { return t.maybe('errors.' + code) || code; },
      targetHref(e) {
        if (!e.target || e.target === '*' || e.target_type === 'node' || e.target_type === 'control_plane') return '';
        return L.buildHash((e.target_type === 'project' ? 'projects/' : 'users/') + enc(e.target));
      },
      auditDetails(e) {
        const d = Object.assign({}, e.details || {}), out = [];
        if (/\.plan$/.test(e.action) && d.to) {
          out.push(t('audit.planChange', { from: this.planName(d.from), to: this.planName(d.to) }));
          delete d.from; delete d.to; delete d.assigned;
        }
        const enforced = (this.s.catalog.data && this.s.catalog.data.enforced) || [];
        for (const k of Object.keys(d)) {
          const v = d[k], info = enforced.find((i) => i.key === k);
          if (e.action === 'project.limits' && k.includes('.')) out.push(L.limitLabel(k) + ': ' + L.auditChange(v, info && info.unit));
          else if (v !== '' && v !== null && !(Array.isArray(v) && !v.length)) out.push((t.maybe('audit.fields.' + k) || k) + ': ' + (k === 'expires' ? L.date(v) : k === 'apps' ? t.maybe('audit.appsStatus.' + v) || v : Array.isArray(v) ? v.join(', ') : v));
        }
        return out;
      },

      // --- session and data
      applyUser(user) {
        const before = this.state, was = this.me;
        this.me = (user && user.id) || '';
        this.meName = (user && (user.nick || user.email || user.id)) || '';
        this.state = !user ? 'signedout' : user.platform_admin ? 'ready' : 'forbidden';
        if (this.state === 'ready' && (before !== 'ready' || was !== this.me)) {
          this.fetch('catalog', '/plans');
          this.load();
        }
      },
      // fetch loads a slot; the answers of older requests are dropped
      fetch(name, path, keep) {
        const s = this.s[name], seq = ++s.seq;
        s.loading = true;
        s.missing = false;
        if (!keep) { s.data = null; s.error = ''; }
        return call('GET', path).then((data) => {
          if (seq !== s.seq) return null;
          s.data = data;
          s.error = '';
          return data;
        }, (err) => {
          if (seq !== s.seq) return null;
          const lost = accessLost(err);
          if (lost) this.state = lost;
          s.missing = err.status === 404 && err.code === 'not_found' && !/unknown admin endpoint/.test(err.detail);
          s.error = errorText(err);
          return null;
        }).finally(() => { if (seq === s.seq) s.loading = false; });
      },
      clear(...names) {
        for (const n of names) { const s = this.s[n]; s.seq++; Object.assign(s, { data: null, error: '', missing: false, loading: false }); }
      },
      title(...parts) { document.title = parts.concat(t('title')).filter(Boolean).join(' · '); },
      load() {
        if (this.state !== 'ready') return;
        const r = this.route;
        clearTimeout(this.timer);
        this.title(r.name === 'search' ? t('nav.search') : t('nav.' + this.section));
        this.searchText = r.name === 'search' ? r.q.q || '' : '';
        switch (r.name) {
          case 'overview': this.loadOverview(); break;
          case 'plans':
            if (!this.s.catalog.data) this.fetch('catalog', '/plans');
            this.fetch('overview', '/overview', true);
            break;
          case 'projects': this.filterText = r.q.q || ''; this.fetch('projects', '/projects?' + this.listQuery(PROJECT_STATES), true); break;
          case 'users': this.filterText = r.q.q || ''; this.fetch('users', '/users?' + this.listQuery(USER_STATES), true); break;
          case 'search':
            this.clear('projects', 'users');
            if (!r.q.q) break;
            this.fetch('projects', '/projects?' + new URLSearchParams({ q: r.q.q, limit: 10 }));
            this.fetch('users', '/users?' + new URLSearchParams({ q: r.q.q, limit: 10 }));
            break;
          case 'portal': this.fetch('portal', '/portal', true); break;
          case 'store': this.loadStore(); break;
          case 'project': this.loadProject(); break;
          case 'user': this.loadUser(); break;
          case 'usage': this.loadUsage(); break;
          case 'audit':
            this.auditForm = { target: r.id, actor: r.q.actor || '', action: r.q.action || '' };
            this.fetch('audit', this.auditPath(), true);
            break;
        }
      },
      listQuery(states) {
        const q = this.route.q, page = Math.max(1, parseInt(q.p, 10) || 1);
        const params = new URLSearchParams(Object.assign({ limit: PAGE, offset: (page - 1) * PAGE }, states[q.state] || states['']));
        if (q.q) params.set('q', q.q);
        if (q.plan) params.set('plan', q.plan);
        return params;
      },
      loadOverview() {
        // limits is shared with the project and user pages: other scope
        const keep = !!this.s.limits.data && this.s.limits.data.scope === 'platform';
        const all = [this.fetch('overview', '/overview', true), this.fetch('health', '/health', true), this.fetch('limits', '/limits', keep), this.fetch('outliers', '/usage/outliers', true), this.fetch('portal', '/portal', true), this.loadNodes(), this.loadVisitors(), this.loadBackups()];
        Promise.all(all).then(() => { this.overviewAt = new Date(); });
      },
      // a Glue without servers has no such endpoint: that is not an error
      loadVisitors(id) { return this.fetch('visitors', '/visitors' + (id ? '?project=' + enc(id) : ''), true).then(() => { this.s.visitors.error = ''; }); },
      loadNodes() { return this.fetch('nodes', '/nodes', true).then(() => { this.s.nodes.error = ''; }); },
      // nor has one without control plane (or an older one) backups
      loadBackups() {
        return this.fetch('backups', '/backups', true).then((d) => { if (!d && this.s.backups.error === t('errors.control_plane_off')) this.s.backups.error = ''; });
      },
      backupName,
      loadProject() {
        const id = this.route.id;
        this.loadNodes();
        this.loadVisitors(id);
        const keep = !!this.project && this.project.id === id;
        if (!keep) this.clear('projectPlan', 'limits', 'resources');
        this.fetch('project', '/projects/' + enc(id), keep).then((p) => {
          if (!p) return;
          this.title(p.name || p.id);
          this.followMove(p);
          this.loadPlan();
          this.loadResources();
        });
      },
      loadUser() {
        const id = this.route.id;
        const keep = !!this.user && this.user.id === id;
        if (!keep) this.clear('userPlan', 'limits');
        this.fetch('user', '/users/' + enc(id), keep).then((u) => {
          if (!u) return;
          this.title(u.nick || u.id);
          this.loadPlan();
        });
      },
      loadPlan() {
        const id = this.route.id, name = this.route.name;
        const mine = this.s.limits.data && this.s.limits.data.scope === name; // otherwise, of another page
        if (name === 'user') {
          this.fetch('userPlan', '/users/' + enc(id) + '/plan', true);
          this.fetch('limits', '/limits?user=' + enc(id), mine);
        } else if (name === 'project' && this.project && !this.project.system && !this.project.deleted) {
          this.fetch('projectPlan', '/projects/' + enc(id) + '/plan', true);
          this.fetch('limits', '/limits?project=' + enc(id), mine);
        }
      },
      loadResources() {
        return this.fetch('resources', '/projects/' + enc(this.route.id) + '/resources', true);
      },
      reloadService(x) {
        x.reloading = true;
        call('GET', '/projects/' + enc(this.project.id) + '/resources?service=' + enc(x.id)).then((r) => {
          if (r.services[0]) Object.assign(x, r.services[0]);
        }, (err) => { x.error = errorText(err); }).finally(() => { x.reloading = false; });
      },
      loadUsage() {
        const r = this.route;
        const q = new URLSearchParams({ from: HcUsage.monthStart(this.usageBack), to: HcUsage.monthEnd(this.usageBack) });
        if (r.scope) q.set(r.scope, r.id);
        const key = q.toString(), keep = this.usageKey === key;
        this.usageKey = key;
        this.fetch('days', '/usage?granularity=day&' + q, keep);
        this.fetch('month', '/usage?granularity=month&' + q, keep).then((m) => { if (m && r.scope) this.title(t('nav.usage'), this.usageName); });
      },
      auditPath(before) {
        const r = this.route, q = new URLSearchParams({ limit: 100 });
        if (r.id) q.set('target', r.id);
        if (r.q.actor) q.set('actor', r.q.actor);
        if (!r.q.action) q.set('changes', '1');
        else if (r.q.action !== '*') q.set('action', r.q.action);
        if (before) q.set('before', before);
        return '/audit?' + q;
      },
      moreAudit() {
        const s = this.s.audit, seq = s.seq;
        this.auditMore = true;
        call('GET', this.auditPath(s.data.next_before)).then((page) => {
          if (seq !== s.seq) return;
          s.data = Object.assign({}, page, { items: s.data.items.concat(page.items) });
        }, (err) => { s.error = errorText(err); }).finally(() => { this.auditMore = false; });
      },

      // --- internal store (kvnode-cp), read only
      loadStore() {
        const r = this.route, base = '/control-plane/' + enc(r.scope);
        this.fetch('store', '/control-plane', true);
        if (!r.scope) return;
        if (r.id) { this.title(t('nav.store'), r.id); this.fetch('record', base + '/' + enc(r.id)); return; }
        this.title(t('nav.store'), this.storeName(r.scope));
        this.filterText = r.q.q || '';
        const page = Math.max(1, parseInt(r.q.p, 10) || 1), keep = this.storeShown === r.scope;
        this.storeShown = r.scope;
        this.fetch('records', base + '?' + new URLSearchParams({ q: r.q.q || '', limit: PAGE, offset: (page - 1) * PAGE }), keep);
      },
      storeName(c) { return t.maybe('store.names.' + c) || c; },
      storeText(v) { return L.recordText(v, t('store.hidden')); },
      // the project a record is about
      storeProject(c, v) {
        if (c === 'cp.projects') return v.id;
        const id = (v.value && v.value.project_id) || '';
        return typeof id === 'string' ? id : '';
      },

      // --- filters: they live in the hash, so every view is a link
      setQuery(change) {
        clearTimeout(this.timer);
        const { parts } = L.parseHash(location.hash);
        const next = L.buildHash(parts.map(enc).join('/'), Object.assign({}, this.route.q, change));
        if (next !== location.hash) location.replace(next); else this.load();
      },
      typed() {
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.setQuery({ q: this.filterText.trim(), p: '' }), 300);
      },
      page(delta) {
        const store = this.route.name === 'store', l = (store ? this.s.records : this.list).data, p = Math.floor(l.offset / l.limit) + 1 + delta;
        location.hash = L.buildHash(store ? 'store/' + enc(this.route.scope) : this.route.name, Object.assign({}, this.route.q, { p: p > 1 ? String(p) : '' }));
        window.scrollTo(0, 0);
      },
      submitSearch() {
        const q = this.searchText.trim();
        if (q) location.hash = L.buildHash('search', { q });
      },
      submitAudit() {
        const f = this.auditForm;
        const next = L.buildHash('audit' + (f.target.trim() ? '/' + enc(f.target.trim()) : ''), { actor: f.actor.trim(), action: f.action });
        if (next !== location.hash) location.hash = next; else this.load();
      },

      // --- dialogs
      open(d) {
        this.dialog = Object.assign({ reason: '', confirm: '', tried: false, busy: false, error: '', danger: false, typeName: false }, d);
        this.$nextTick(() => {
          const el = this.$refs.dialog;
          if (!el.open) el.showModal();
          const field = d.focus && document.getElementById('raise-' + d.focus);
          (field || this.$refs.focus || this.$refs.reason).focus();
        });
      },
      closeDialog() {
        if (this.$refs.dialog.open) this.$refs.dialog.close();
        this.dialog = null;
      },
      target() {
        const o = this.route.name === 'project' ? this.project : this.user;
        return { scope: this.route.name, id: o.id, name: o.name || o.nick || o.id };
      },
      openAction(op) {
        const x = this.target();
        this.open(Object.assign(x, {
          kind: 'action', op, title: t('actions.' + op + '.title', { name: x.name }), submit: t('actions.' + op + '.confirm'),
          danger: op === 'suspend' || op === 'delete' || op === 'ban', typeName: op === 'delete',
        }));
        if (op === 'delete' && !this.s.resources.data && !this.s.resources.loading) this.loadResources();
      },
      openPlan() {
        const x = this.target(), c = this.s.catalog.data;
        const d = { kind: 'plan', submit: t('plan.dialog.confirm'), affected: [], kept: 0, rows: [] };
        if (x.scope === 'project') {
          const v = this.s.projectPlan.data;
          const account = v.account_assignment && c.plans.some((p) => p.id === v.account_assignment.plan) ? v.account_assignment.plan : '';
          Object.assign(d, { title: t('plan.dialog.titleProject', { name: x.name }), inherit: account || c.default, inheritSource: account ? 'account' : 'default',
            current: (v.project_assignment && v.project_assignment.plan) || '', rows: this.projectLimits ? this.projectLimits.limits : [] });
        } else {
          const v = this.s.userPlan.data;
          const live = v.projects.filter((p) => !p.deleted);
          const affected = live.filter((p) => p.source !== 'project').map((p) => p.id);
          const now = c.plans.find((p) => p.id === v.plan.id) || { limits: {} };
          // the worst consumption of the affected projects, against the plan alone
          const limits = (this.accountLimits || []).filter((p) => affected.includes(p.id));
          const rows = (c.enforced || []).map((i) => {
            const used = limits.map((p) => p.limits.find((r) => r.key === i.key)).map((r) => r && r.used).filter((n) => typeof n === 'number');
            return { key: i.key, unit: i.unit, limit: now.limits[i.key] === undefined ? null : now.limits[i.key], used: used.length ? Math.max(...used) : null };
          });
          Object.assign(d, { title: t('plan.dialog.titleUser', { name: x.name }), inherit: c.default, inheritSource: 'default',
            current: v.source === 'account' ? v.plan.id : '', rows, affected, kept: live.length - affected.length });
        }
        d.plan = d.current;
        this.open(Object.assign(x, d));
      },
      openRaise(key) {
        const x = this.target(), enforced = this.s.catalog.data.enforced || [];
        const limits = this.projectLimits;
        const rows = limits.limits.filter((r) => r.plan !== null && r.plan !== undefined).map((r) => {
          const info = enforced.find((i) => i.key === r.key) || {};
          const o = r.override && !r.override.expired && L.isAbove(r.plan, r.override.value) ? r.override : null;
          const initial = o ? o.value : undefined;
          const u = L.inputUnit(r.key, r.unit);
          return {
            key: r.key, scope: r.scope, unit: r.unit, plan: r.plan, limit: r.limit, initial, max: info.max || 0, options: info.options || [],
            used: r.used === undefined || Array.isArray(r.used) ? null : r.used, hint: (L.LIMITS[r.key] && L.LIMITS[r.key].hint) || '',
            text: o && typeof initial === 'number' ? L.toInput(initial, r.key, r.unit) : '', noLimit: !!o && initial === null,
            list: Array.isArray(r.plan) ? L.generous(r.plan, initial).slice() : [],
            placeholder: L.toInput(r.plan, r.key, r.unit), inputUnit: u.unit,
          };
        });
        const row = key && limits.limits.find((r) => r.key === key);
        const expires = (row && row.override && !row.override.expired && row.override.expires) || '';
        this.open(Object.assign(x, {
          kind: 'raise', title: t('plan.raiseDialog.title', { name: x.name }), submit: t('plan.raiseDialog.confirm'), planName: limits.plan.name,
          rows, focus: key, focusExpires: expires, expiry: expires ? 'date' : 'never', date: expires ? isoDay(new Date(expires)) : '',
        }));
      },
      // --- where the visitors come from
      countryName: L.countryName,
      adviceText(x, key) { return t('servers.visitors.' + (key || (x.advice.ready ? 'ready' : 'later')), { to: x.advice.to, ms: x.advice.saving_ms, share: L.percent(x.advice.share) }); },
      // --- moves between servers
      moveFailure(last) { return !last || !last.error || last.error === 'cancelled' ? '' : /keys of their own/.test(last.error) ? t('servers.move.keys') : last.error; },
      openCancelMove() {
        const x = this.target();
        this.open(Object.assign(x, { kind: 'cancelMove', title: t('servers.move.cancelTitle', { name: x.name }), text: t('servers.move.cancelText'), submit: t('servers.move.cancel') }));
      },
      // follow a move until it ends
      followMove(p) {
        clearTimeout(this.moveTimer);
        if (!p || !p.move || !(p.move.to || (p.move.old_copies || []).some((c) => c.until / 1e6 < Date.now()))) return;
        this.moveTimer = setTimeout(() => {
          if (this.route.name !== 'project' || this.route.id !== p.id) return;
          this.fetch('project', '/projects/' + enc(p.id), true).then((now) => {
            if (p.move.to && now && !(now.move && now.move.to)) this.load(); else this.followMove(now || p);
          });
        }, 2500);
      },
      openNode() {
        const x = this.target(), current = this.project.node;
        this.open(Object.assign(x, { kind: 'node', current, node: '', force: false, askForce: !!(this.project.move && this.project.move.last && /keys of their own/.test(this.project.move.last.error || '')), title: t('servers.move.title', { name: x.name }), submit: t('servers.move.confirm'), options: this.servers.filter((n) => n.id !== current).map((n) => n.id) }));
        const hint = this.projectVisitors && this.projectVisitors.advice;
        this.dialog.node = hint && this.dialog.options.includes(hint.to) ? hint.to : this.dialog.options[0];
      },
      openNew(n) {
        this.open({ kind: 'newProjects', id: n.id, name: n.id, title: t('servers.newDialog.title', { name: n.id }), text: t('servers.newDialog.text'), submit: t('servers.newDialog.confirm') });
      },
      openReset(r) {
        const x = this.target(), label = L.limitLabel(r.key);
        this.open(Object.assign(x, {
          kind: 'reset', key: r.key, label, title: t('plan.resetDialog.title', { label }), submit: t('plan.resetDialog.confirm'),
          text: t('plan.resetDialog.text', { from: L.limitText(r.limit, r.unit), to: L.limitText(r.plan, r.unit), name: x.name }),
        }));
      },
      // --- portal
      portalImage(e, img) { return '/v1/admin/portal/' + enc(e.project_id) + '/images/' + enc(img.id); },
      portalActions(e) { return L.portalActions(e); },
      portalReports(e) { return Object.keys(e.reports).sort().map((k) => t('portal.reasons.' + k) + ': ' + L.number(e.reports[k])).join(', '); },
      portalAct(e, op) {
        const name = e.title || e.project_name;
        if (op === 'reject' || op === 'hide') {
          this.open({ kind: 'portal', op, id: e.project_id, name, version: e.version, danger: op === 'hide', title: t('portal.dialog.' + op, { name }), text: t('portal.dialog.' + op + 'Text'), hint: t('portal.dialog.reasonHint'), submit: t('portal.actions.' + op) });
          return;
        }
        this.portalBusy = e.project_id;
        call('POST', '/portal/' + enc(e.project_id) + '/' + op, { version: e.version }).then(() => {
          this.notice = { kind: 'ok', text: t('portal.done.' + op, { name }) };
        }, (err) => {
          const lost = accessLost(err);
          if (lost) this.state = lost;
          this.notice = { kind: 'error', text: errorText(err) };
        }).finally(() => { this.portalBusy = ''; this.load(); });
      },

      raiseError(r) {
        const v = rowValue(r);
        if (v === undefined || v === null) return '';
        if (typeof v === 'number' && isNaN(v)) return t('plan.raiseDialog.invalid');
        if (!L.isAbove(r.plan, v)) return t('plan.raiseDialog.above', { plan: L.limitText(r.plan, r.unit) });
        return r.max && v > r.max ? t('plan.raiseDialog.max', { max: L.limitText(r.max, r.unit) }) : '';
      },
      submitDialog() {
        const d = this.dialog;
        if (!d || d.busy) return;
        d.tried = true;
        if (!d.reason.trim() || !this.confirmOK) return;
        const base = d.kind === 'portal' ? '/portal/' + enc(d.id) : (d.scope === 'project' ? '/projects/' : '/users/') + enc(d.id);
        const body = { reason: d.reason.trim() };
        let path, done;
        switch (d.kind) {
          case 'action': {
            const op = { restart: 'resume' }[d.op] || d.op;
            path = base + '/' + op;
            // Glue asks for the name or the id: typed by the person only where it cannot be undone
            if (op === 'delete' || op === 'suspend' || op === 'ban') body.confirm = d.typeName ? d.confirm.trim() : d.id;
            done = (res) => t('actions.' + d.op + (res.changed ? '.done' : '.noop'), {
              name: d.name, sessions: tn('actions.sessionsCount', res.closed_sessions || 0),
            }) + (res.lost_hosts && res.lost_hosts.length ? ' ' + t('actions.lostHosts', { hosts: res.lost_hosts.join(', ') }) : '') + appsText(res.apps, L.stopsApps(op));
            break;
          }
          case 'node':
            path = base + '/move';
            body.confirm = d.node;
            if (d.force) body.force = true;
            done = (res) => t('servers.move.' + (res.changed ? 'started' : 'noop'), { name: d.name, server: d.node });
            break;
          case 'cancelMove':
            path = base + '/move/cancel';
            done = () => t('servers.move.cancelled', { name: d.name });
            break;
          case 'newProjects':
            path = '/nodes/' + enc(d.id) + '/new-projects';
            done = () => t('servers.newDialog.done', { name: d.id });
            break;
          case 'portal':
            path = base + '/' + d.op;
            body.version = d.version;
            done = () => t('portal.done.' + d.op, { name: d.name });
            break;
          case 'plan':
            if (d.plan === d.current) return;
            path = base + '/plan';
            body.plan = d.plan;
            done = (res) => t('plan.dialog.' + (res.changed ? 'done' : 'noop'), { name: d.name, plan: this.planName(d.plan || d.inherit) });
            break;
          case 'raise': {
            const p = this.raisePlan;
            if (p.invalid || p.badDate || !p.lines.length) return;
            path = base + '/limits';
            if (Object.keys(p.limits).length) Object.assign(body, { limits: p.limits, expires: p.expires });
            if (p.reset.length) body.reset = p.reset;
            done = (res) => t('plan.raiseDialog.' + (res.changed ? 'done' : 'noop'), { name: d.name });
            break;
          }
          case 'reset':
            path = base + '/limits';
            body.reset = [d.key];
            done = () => t('plan.resetDialog.done', { label: d.label, name: d.name });
            break;
        }
        d.busy = true;
        d.error = '';
        call('POST', path, body).then((res) => {
          this.closeDialog();
          this.notice = { kind: res.lost_hosts && res.lost_hosts.length ? 'warning' : L.appsLevel(res.apps, L.stopsApps(d.op)), text: done(res), items: ((res.apps && res.apps.items) || []).filter((i) => i.error) };
          this.load();
        }, (err) => {
          d.busy = false;
          const lost = accessLost(err);
          if (lost) { this.closeDialog(); this.state = lost; return; }
          d.error = errorText(err);
          if (err.status === 409 || err.code === 'cleanup_incomplete') this.load(); // what is behind has changed
        });
      },
    }),
  });

  // what a suspension, a deletion or a resume did to the apps, after the main sentence
  function appsText(apps, suspending) {
    const parts = L.appsParts(apps, suspending).map((p) => (p.n === undefined ? t('actions.apps.' + p.key, { error: p.error || t('errors.noDetail') }) : tn('actions.apps.' + p.key, p.n)));
    return parts.length ? ' ' + t('actions.apps.all', { list: parts.join('; ') }) : '';
  }

  // value of a row of the raise dialog: undefined = what the plan gives
  function rowValue(r) {
    if (r.unit === 'list') return r.list.length > r.plan.length ? r.options.filter((o) => r.list.includes(o)) : undefined;
    if (r.noLimit) return null;
    return String(r.text).trim() === '' ? undefined : L.parseInput(r.text, r.key, r.unit);
  }
  function isoDay(d) { return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); }
  // ms of the expiry of the dialog: the end of the day chosen
  function expiryDate(d) {
    if (d.expiry === 'date') {
      const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d.date);
      return m ? new Date(+m[1], m[2] - 1, +m[3], 23, 59, 59).getTime() : 0;
    }
    const at = new Date();
    return new Date(at.getFullYear(), at.getMonth(), at.getDate() + Number(d.expiry), 23, 59, 59).getTime();
  }

  // item of XaLib.portalAttention -> what a row shows
  function portalRow(a) {
    if (a.error) return { level: 'warning', badge: 'hola-badge--warning', lines: [t('attention.unchecked', { source: t('attention.sources.portal'), error: a.error })] };
    return { level: a.level, badge: a.level === 'warning' ? 'hola-badge--warning' : 'hola-badge--info', name: t('nav.portal'), nameHref: '#/portal', lines: [tn('portal.attention.' + a.kind, a.n)], href: '#/portal', link: t('portal.open') };
  }

  // item of XaLib.attention -> what a row shows
  function backupName(name) { return t.maybe('backups.names.' + name) || t('backups.server', { name }); }
  function attentionRow(a) {
    const project = a.project && L.buildHash('projects/' + enc(a.project));
    const row = { level: a.level, badge: { danger: 'hola-badge--danger', warning: 'hola-badge--warning' }[a.level] || 'hola-badge--info', name: a.name || '', nameHref: a.name ? project : '', tag: '', lines: [], href: '', link: '' };
    const link = (href, key) => { row.href = href; row.link = t('attention.' + key); };
    const rows = (list) => list.map((r) => t('attention.rowText', { label: L.limitLabel(r.key) + (r.resource ? ' (' + L.shortResource(r.resource) + ')' : ''), used: L.limitText(r.used, r.unit), limit: L.limitText(r.limit, r.unit) }));
    // several projects of an account: the item is about the account
    const shared = (path, key) => {
      if (a.projects.length < 2) return;
      row.name = common.person(a.account);
      row.nameHref = L.buildHash('users/' + enc(a.account.id));
      row.tag = t('attention.account') + ' · ' + row.tag;
      row.lines.push(t('attention.projects', { list: a.projects.map((p) => p.name).join(', ') }));
      link(L.buildHash(path + enc(a.account.id)), key);
    };
    switch (a.kind) {
      case 'unchecked': row.lines = [t('attention.unchecked', { source: t.maybe('attention.sources.' + a.source) || a.source, error: a.error })]; break;
      case 'source': row.lines = [t('attention.source', { service: service(a.service) + (a.node ? ' (' + a.node + ')' : ''), detail: a.detail === 'unsupported' ? t('resources.unsupported') : a.detail })]; break;
      case 'glue': row.lines = [t('attention.glue', { check: a.check, detail: a.detail || t('errors.noDetail') })]; break;
      case 'backup': {
        const b = a.backup;
        row.name = t('backups.of', { name: backupName(b.name) });
        row.lines = [b.status === 'late' ? t('backups.lateText') : t('backups.failedText', { date: L.date(b.at), error: b.error || t('errors.noDetail') }),
          b.last_ok ? t('backups.lastGood', { date: L.date(b.last_ok) }) : t('backups.never')];
        break;
      }
      case 'service': row.lines = [t('attention.service', { service: service(a.service) + (a.node ? ' (' + a.node + ')' : ''), detail: a.detail })]; if (project) link(project, 'open'); break;
      case 'leftover': row.lines = [t('attention.leftover.' + a.state, { n: tn('attention.apps', a.active), service: service(a.service) })]; if (a.state === 'unknown') row.nameHref = ''; break;
      case 'over': case 'near': row.tag = t('attention.' + a.kind); row.lines = rows(a.rows); link(project, 'adjust'); shared('users/', 'adjust'); break;
      case 'quota':
        row.tag = t('attention.quota');
        row.lines = a.rows.map((q) => { const [s, m] = q.key.split('/'); return t('attention.rowText', { label: service(s) + ', ' + HcUsage.label(m), used: HcUsage.format(q.used, q.unit), limit: q.unit === 'bytes' ? L.limitBytes(q.quota) : HcUsage.format(q.quota, q.unit) }); });
        link(L.buildHash('usage/project/' + enc(a.project)), 'usage');
        shared('usage/user/', 'usage');
        break;
      case 'spike': {
        const s = a.spike;
        row.tag = a.system ? t('common.system') : '';
        row.lines = [t('attention.' + (s.average ? 'spike' : 'spikeNew'), { meter: service(s.service) + ', ' + HcUsage.label(s.meter), value: HcUsage.format(s.value, s.unit), day: L.day(s.day), average: HcUsage.format(s.average, s.unit) })];
        link(L.buildHash('usage/project/' + enc(a.project)), 'usage');
        break;
      }
      case 'expiring': row.lines = [t('attention.expiring', { label: L.limitLabel(a.raised.key), date: L.day(a.raised.expires) })]; link(project, 'adjust'); break;
    }
    return row;
  }

  for (const name of Object.keys(components)) app.component(name, components[name]);
  app.component('hc-usage', HcUsage.component);
  HcUsage.installCSS();
  const mount = () => app.mount('#admin');
  if (window.HolaUI) HolaUI.ready().then(mount, mount); else mount();
})();
