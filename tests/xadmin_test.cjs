// Pure functions of /xadmin/ : node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const www = path.join(__dirname, '../statics/www/xadmin');
const L = require(path.join(www, 'lib.js'));

// XaTexts expects a window with XaLib
const texts = (() => {
  const window = {};
  new Function('window', 'XaLib', fs.readFileSync(path.join(www, 'texts.js'), 'utf8'))(window, L);
  return window.XaTexts;
})();

test('values of limits in words', () => {
  assert.equal(L.limitText(null, 'count'), 'Sin límite');
  assert.equal(L.limitText(500, 'millicores'), '0,5 núcleos');
  assert.equal(L.limitText(1000, 'millicores'), '1 núcleo');
  assert.equal(L.limitText(512, 'MiB'), '512 MiB');
  assert.equal(L.limitText(2048, 'MiB'), '2 GiB');
  assert.equal(L.limitText(5e9, 'bytes'), '5 GB');
  assert.equal(L.limitText(1048576, 'bytes'), '1 MiB');
  assert.equal(L.limitText(['off', 'daily'], 'list'), 'sin copias, diaria');
});

test('what a person types', () => {
  const cpu = 'run.max_total_cpu_millicores';
  assert.equal(L.parseInput('0,5', cpu, 'millicores'), 500);
  assert.equal(L.parseInput(' 2.25 ', cpu, 'millicores'), 2250);
  assert.equal(L.parseInput('20', 'run.max_image_bytes_per_container', 'bytes'), 20e9);
  assert.equal(L.parseInput('2', 'run.max_config_file_bytes', 'bytes'), 2097152);
  assert.equal(L.parseInput('50', 'kvnode.max_storage_bytes', 'bytes'), 50e6);
  for (const bad of ['', '0', '-1', '1e3', 'dos', '1,2,3', null]) assert.ok(Number.isNaN(L.parseInput(bad, 'run.max_containers', 'count')), String(bad));
  assert.equal(L.toInput(2250, cpu, 'millicores'), '2,25');
});

test('the more generous of plan and override', () => {
  assert.equal(L.generous(3, undefined), 3);
  assert.equal(L.generous(3, 5), 5);
  assert.equal(L.generous(10, 5), 10);
  assert.equal(L.generous(3, null), null);
  assert.equal(L.generous(null, 5), null);
  assert.equal(L.generous(undefined, 5), null);
  assert.deepEqual(L.generous(['off'], ['daily']), ['off', 'daily']);
  assert.equal(L.isAbove(3, 3), false);
});

test('effects of a plan', () => {
  const rows = [
    { key: 'run.max_containers', unit: 'count', limit: 10, used: 4 },
    { key: 'run.max_total_memory_mib', unit: 'MiB', limit: 4096, used: 1024, override: { value: 4096 } },
    { key: 'run.max_backups_keep', unit: 'count', limit: 7, used: 7 },
  ];
  const e = L.planEffects(rows, { 'run.max_containers': 1, 'run.max_total_memory_mib': 512, 'run.max_backups_keep': 7 });
  assert.deepEqual(e.changes, [{ key: 'run.max_containers', unit: 'count', from: 10, to: 1 }]);
  assert.deepEqual(e.over, ['run.max_containers']);
  assert.equal(e.raised, true);
  // an expired override does not count
  rows[1].override.expired = true;
  assert.equal(L.planEffects(rows, { 'run.max_total_memory_mib': 512 }).raised, false);
});

test('raising an app over the total of the account is useless', () => {
  assert.deepEqual(L.uselessRaises({ 'run.max_cpu_millicores_per_container': 4000, 'run.max_total_cpu_millicores': 1000 }),
    [{ app: 'run.max_cpu_millicores_per_container', total: 'run.max_total_cpu_millicores' }]);
  assert.deepEqual(L.uselessRaises({ 'run.max_cpu_millicores_per_container': 4000, 'run.max_total_cpu_millicores': null }), []);
});

test('more apps are useless without CPU or memory left', () => {
  const values = { 'run.max_containers': 5, 'run.max_total_cpu_millicores': 250, 'run.max_cpu_millicores_per_container': 250, 'run.max_total_memory_mib': 512, 'run.max_memory_mib_per_container': 256 };
  const used = { 'run.max_total_cpu_millicores': 250, 'run.max_total_memory_mib': 256 };
  assert.deepEqual(L.uselessRaises(values, used), [{ app: 'run.max_containers', total: 'run.max_total_cpu_millicores' }]);
  assert.deepEqual(L.uselessRaises(values, { 'run.max_total_cpu_millicores': null }), []);
});

test('changes of the audit log in words', () => {
  assert.equal(L.auditChange('1000 -> unlimited', 'millicores'), '1 núcleo → Sin límite');
  assert.equal(L.auditChange('off -> off daily', 'list'), 'sin copias → sin copias, diaria');
  assert.equal(L.auditChange('1 -> 5', undefined), '1 → 5');
});

test('attention: a source that failed is never silence', () => {
  const none = { data: null, error: '' };
  const src = { health: { data: null, error: 'x' }, limits: none, outliers: none, overview: none };
  assert.deepEqual(L.attention(src, 0).map((a) => a.kind), ['unchecked']);
  const down = { data: { glue: { checks: {} }, services: [{ id: 'run', status: 'down' }, { id: 'files', status: 'up' }] }, error: '' };
  const limits = { data: { sources: [{ service: 'run', status: 'ok' }], projects: [
    { id: 'a', name: 'A', limits: [{ key: 'run.max_containers', level: 'near' }] },
    { id: 'b', name: 'B', limits: [{ key: 'run.max_containers', level: 'over' }] },
  ] }, error: '' };
  const items = L.attention({ health: down, limits, outliers: none, overview: none }, 0);
  assert.deepEqual(items.map((a) => a.kind + (a.project || '')), ['service', 'overb', 'neara']); // most serious first
});

test('attention: what the account uses is said once', () => {
  const none = { data: null, error: '' };
  const row = { key: 'run.max_containers', scope: 'account', level: 'over', used: 4, limit: 1 };
  const app = { key: 'run.max_memory_mib_per_container', scope: 'app', level: 'over', used: 512, limit: 256 };
  const account = { id: 'u', nick: 'U' };
  const limits = { error: '', data: { projects: [
    { id: 'a', name: 'A', account, limits: [row, app] }, { id: 'b', name: 'B', account, limits: [row] },
    { id: 'c', name: 'C', account, limits: [Object.assign({}, row, { limit: 2, override: { value: 2 } })] }, { id: 'd', name: 'D', account: { id: 'v' }, limits: [row] },
  ] } };
  const items = L.attention({ health: none, limits, outliers: none, overview: none }, 0);
  assert.deepEqual(items.map((i) => i.projects.map((p) => p.id).join('+')), ['a+b', 'a', 'c', 'd']);
});

test('the apps of a suspended project', () => {
  const keys = (apps, suspending) => L.appsParts(apps, suspending).map((p) => p.key + (p.n ? ':' + p.n : '')).join(' ');
  const ok = (o) => Object.assign({ status: 'ok', stopped: 0, started: 0, pending: 0, failed: 0, untouched: 0 }, o);
  assert.equal(keys(ok({ stopped: 2, untouched: 1 }), true), 'stopped:2');
  assert.equal(keys(ok({ started: 1, pending: 1, failed: 1 }), false), 'started:1 starting:1 notStarted:1');
  assert.equal(keys(ok({ untouched: 3 }), true), 'noneStopped');
  assert.equal(keys(ok({ untouched: 3 }), false), 'noneStarted');
  // an old Run: they go on when suspending, and there was nothing to start
  assert.equal(keys({ status: 'unsupported' }, true), 'unsupported');
  assert.equal(keys({ status: 'unsupported' }, false), '');
  assert.equal(keys({ status: 'error', error: 'timeout' }, true), 'error');
  assert.equal(keys(undefined, true), '');
  // never a green notice over apps that are not as they should
  assert.equal(L.appsLevel(ok({ stopped: 1 }), true), 'ok');
  assert.equal(L.appsLevel(ok({ stopped: 1, failed: 1 }), true), 'warning');
  assert.equal(L.appsLevel({ status: 'unsupported' }, true), 'warning');
  assert.equal(L.appsLevel({ status: 'error' }, false), 'warning');
  for (const suspending of [true, false]) for (const status of ['ok', 'unsupported', 'error']) for (const p of L.appsParts(ok({ status, stopped: 1, started: 1, pending: 1, failed: 1 }), suspending)) {
    const key = 'actions.apps.' + p.key;
    assert.notEqual(p.n ? texts.tn(key, p.n) : texts.t(key), key);
  }
});

test('restoring a project starts its apps, deleting it stops them', () => {
  assert.deepEqual(['suspend', 'delete', 'resume', 'restart', 'restore'].map(L.stopsApps), [true, true, false, false, false]);
});

test('hash routes', () => {
  const h = L.buildHash('projects', { q: 'a&b=c', state: '', p: '2' });
  assert.equal(h, '#/projects?q=a%26b%3Dc&p=2');
  assert.deepEqual(L.parseHash(h), { parts: ['projects'], query: { q: 'a&b=c', p: '2' } });
  assert.deepEqual(L.parseHash('#/users/a%2Fb').parts, ['users', 'a/b']);
  assert.deepEqual(L.parseHash('#/users/%').parts, ['users', '%']);
  assert.deepEqual(L.parseHash('').parts, []);
});

test('links made from data', () => {
  assert.equal(L.safeURL('javascript:alert(1)'), '');
  assert.equal(L.safeURL('https://x.y/'), 'https://x.y/');
  const loc = { protocol: 'http:', port: '19000' };
  assert.equal(L.hostURL('a.localhost', loc), 'http://a.localhost:19000/');
  for (const bad of ['evil.com/x', 'a b', 'user@evil', '"><script>', '*.x.com']) assert.equal(L.hostURL(bad, loc), '', bad);
});

test('every text used by the page exists', () => {
  const src = fs.readFileSync(path.join(www, 'index.html'), 'utf8') + fs.readFileSync(path.join(www, 'app.js'), 'utf8');
  const keys = [...src.matchAll(/(?<![\w.])tn?\('([\w.]+)'\s*[,)]/g)].map((m) => m[1]);
  assert.ok(keys.length > 150);
  const missing = [...new Set(keys)].filter((k) => texts.t(k) === k && texts.tn(k, 1) === k);
  assert.deepEqual(missing, []);
  assert.equal(texts.t('audit.actions.project.plan'), 'Cambio de plan');
  assert.equal(texts.tn('attention.apps', 2), '2 aplicaciones');
});

test('no HTML is built from data', () => {
  for (const f of ['index.html', 'app.js', 'lib.js', 'texts.js']) {
    assert.doesNotMatch(fs.readFileSync(path.join(www, f), 'utf8'), /v-html|innerHTML|insertAdjacentHTML|document\.write/, f);
  }
});

test('portal: what an entry needs', () => {
  const e = (o) => Object.assign({ enabled: true, status: 'approved', visible: true, changed: false, featured_at: 0, reports: {} }, o);
  assert.equal(L.portalGroup(e({ status: 'pending' })), 'review');
  assert.equal(L.portalGroup(e({ status: 'pending', enabled: false })), 'withdrawn');
  assert.equal(L.portalGroup(e({})), 'published');
  assert.equal(L.portalGroup(e({ changed: true })), 'review');
  assert.equal(L.portalGroup(e({ reports: { scam: 1 } })), 'review');
  assert.equal(L.portalGroup(e({ status: 'hidden' })), 'withdrawn');
  assert.deepEqual(L.portalActions(e({ status: 'pending' })), ['approve', 'reject']);
  assert.deepEqual(L.portalActions(e({ status: 'hidden' })), ['approve']);
  assert.deepEqual(L.portalActions(e({ changed: true, featured_at: 5 })), ['review', 'unfeature', 'hide']);
  const items = [e({ reports: { broken: 2 } }), e({ status: 'pending' }), e({ status: 'pending', enabled: false }), e({ changed: true })];
  assert.deepEqual(L.portalAttention({ data: { items } }).map((a) => a.kind + a.n), ['reported1', 'pending1', 'changed1']);
  for (const a of ['approve', 'reject', 'hide', 'review', 'feature', 'unfeature']) {
    for (const g of ['actions', 'done']) assert.notEqual(texts.t('portal.' + g + '.' + a), 'portal.' + g + '.' + a);
    assert.notEqual(texts.t('audit.actions.portal.' + a), 'audit.actions.portal.' + a);
  }
});

test('internal store: hidden values and names', () => {
  assert.equal(L.recordText({ id: 'a', ct: { $hidden: true }, l: [{ x: { $hidden: true } }] }, '(oculto)'),
    JSON.stringify({ id: 'a', ct: '(oculto)', l: [{ x: '(oculto)' }] }, null, 2));
  for (const c of ['projects', 'hosts', 'apikeys', 'instances', 'meta', 'revocations', 'certs', 'locks']) {
    assert.notEqual(texts.t('store.names.cp.' + c), 'store.names.cp.' + c);
  }
});

test('backups that need attention', () => {
  const none = { data: null, error: '' };
  const src = (backups) => ({ health: none, limits: none, outliers: none, overview: none, backups });
  const items = ['ok', 'failed', 'late'].map((status) => ({ name: status, status }));
  assert.deepEqual(L.attention(src({ data: { items }, error: '' }), 0).map((a) => a.kind + ':' + a.level + ':' + a.backup.status), ['backup:danger:failed', 'backup:danger:late']);
  assert.deepEqual(L.attention(src({ data: null, error: 'x' }), 0).map((a) => a.kind + ':' + a.source), ['unchecked:backups']);
  for (const k of ['ok', 'failed', 'late', 'names.main', 'names.control-plane']) assert.notEqual(texts.t('backups.' + k), 'backups.' + k);
});

test('where the visitors come from', () => {
  assert.equal(L.countryName('ES'), 'España');
  assert.equal(L.countryName('?'), '?');
  for (const k of ['ready', 'later', 'title', 'none', 'noCountries', 'hint', 'source']) assert.notEqual(texts.t('servers.visitors.' + k), 'servers.visitors.' + k);
  assert.match(texts.t('servers.visitors.ready', { to: 'wall3', ms: 74, share: L.percent(0.8) }), /wall3.*74 ms.*80/);
  assert.match(texts.tn('servers.visitors.together', 1, { node: 'main' }), /otro proyecto/);
});

test('names in the DNS', () => {
  for (const k of ['direct', 'creating', 'deleting', 'blocked']) assert.match(texts.t('servers.dns.' + k, { host: 'a.b', problem: 'no' }), /a\.b/);
});
