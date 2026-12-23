/* Usage views of the console (usage.html and xadmin/): Spanish labels
 * of the meters, es-ES formatting of their units and a Vue 3 component
 * <hc-usage> with one card per meter (month value + daily bars).
 *
 * Data: lines of Glue's usage API (GET /v1/usage, GET /v1/admin/usage):
 *   {project_id, service, meter, unit, bucket, quantity, gauge,
 *    level: {max, avg, last, last_at, hours, integral, integral_unit}}
 * Counters (quantity = sum) and gauges (level; quantity = max level).
 */
(function (global) {
  'use strict';

  const LANG = 'es-ES';
  const num = new Intl.NumberFormat(LANG, { maximumFractionDigits: 2 });
  const int = new Intl.NumberFormat(LANG, { maximumFractionDigits: 0 });
  const dayFmt = new Intl.DateTimeFormat(LANG, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const monthFmt = new Intl.DateTimeFormat(LANG, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const timeFmt = new Intl.DateTimeFormat(LANG, { dateStyle: 'medium', timeStyle: 'short' });

  // meter -> label, short hint; order of the cards
  const METERS = {
    requests: { label: 'Peticiones', hint: 'Peticiones HTTP que han pasado por Glue.' },
    egress_bytes: { label: 'Tráfico de salida', hint: 'Bytes enviados a los clientes.' },
    ingress_bytes: { label: 'Tráfico de entrada', hint: 'Bytes recibidos de los clientes.' },
    invocations: { label: 'Invocaciones', hint: 'Ejecuciones de lambdas.' },
    exec_ms: { label: 'Tiempo de ejecución', hint: 'Tiempo total de ejecución de las lambdas.' },
    vcpu_seconds: { label: 'CPU', hint: 'vCPU reservadas por los contenedores en marcha, por tiempo.' },
    gib_seconds: { label: 'Memoria', hint: 'Memoria reservada por los contenedores en marcha, por tiempo.' },
    image_bytes: { label: 'Imágenes de contenedor', hint: 'Espacio de las imágenes en el registro.' },
    volume_bytes: { label: 'Volúmenes', hint: 'Espacio de los volúmenes de los contenedores.' },
    storage_bytes: { label: 'Almacenamiento', hint: 'Espacio ocupado.' },
    ops: { label: 'Operaciones', hint: 'Operaciones sobre las bases de datos.' },
    ingest_bytes: { label: 'Logs recibidos', hint: 'Bytes de logs recibidos.' },
    retained_bytes: { label: 'Logs guardados', hint: 'Espacio que ocupan los logs guardados.' },
    log_bytes: { label: 'Logs', hint: 'Bytes de logs.' },
  };
  const ORDER = Object.keys(METERS);
  const SERVICES = { glue: 'Glue', lambdas: 'Lambdas', run: 'Run', inceptiondb: 'InceptionDB', logs: 'Logs', files: 'Archivos' };

  function bytes(n) {
    if (n == null || isNaN(n)) return '—';
    const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
    let i = 0;
    while (Math.abs(n) >= 1024 && i < units.length - 1) { n /= 1024; i++; }
    return num.format(n) + ' ' + units[i];
  }
  function duration(ms) {
    if (ms < 1000) return num.format(ms) + ' ms';
    const s = ms / 1000;
    if (s < 120) return num.format(s) + ' s';
    if (s < 7200) return num.format(s / 60) + ' min';
    return num.format(s / 3600) + ' h';
  }
  // value with its unit, in Spanish
  function format(value, unit) {
    if (value == null || isNaN(value)) return '—';
    switch (unit) {
      case 'bytes': return bytes(value);
      case 'bytes*h': return bytes(value).replace(/ (\w+)$/, ' $1·h');
      case 'ms': return duration(value);
      case 's': return value >= 7200 ? num.format(value / 3600) + ' vCPU·h' : num.format(value) + ' vCPU·s';
      case 'GiB*s': return value >= 7200 ? num.format(value / 3600) + ' GiB·h' : num.format(value) + ' GiB·s';
      case 'count': return int.format(value);
    }
    return num.format(value) + ' ' + String(unit).replace(/\*/g, '·');
  }
  function label(meter) { return (METERS[meter] && METERS[meter].label) || meter; }
  function service(id) { return SERVICES[id] || id; }

  // headline of a line: counters their total, gauges their last level
  function headline(l) { return l.gauge && l.level ? l.level.last : l.quantity; }
  function key(l) { return l.service + '/' + l.meter + '/' + l.unit + (l.gauge ? '/g' : ''); }

  // cards: one per (service, meter, unit) of the month lines, with the
  // daily values of the same key (bars)
  function cards(month, days, from) {
    const byKey = new Map();
    for (const l of month || []) {
      byKey.set(key(l), { line: l, days: new Map() });
    }
    for (const l of days || []) {
      let c = byKey.get(key(l));
      if (!c) { c = { line: null, days: new Map() }; byKey.set(key(l), c); }
      c.days.set(l.bucket, l);
    }
    const out = [];
    for (const [k, c] of byKey) {
      const l = c.line || [...c.days.values()].pop();
      out.push({ key: k, line: l, bars: bars(c.days, from, l) });
    }
    out.sort((a, b) => {
      const oa = ORDER.indexOf(a.line.meter), ob = ORDER.indexOf(b.line.meter);
      if (oa !== ob) return (oa < 0 ? 99 : oa) - (ob < 0 ? 99 : ob);
      return a.key < b.key ? -1 : 1;
    });
    return out;
  }
  // one bar per day from the start of the month to today (UTC)
  function bars(days, from, line) {
    const start = from ? new Date(from) : new Date();
    const first = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1);
    const now = new Date();
    const endMonth = Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1);
    const end = Math.min(endMonth, Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
    const out = [];
    let max = 0;
    for (let t = first; t < end; t += 86400000) {
      const iso = new Date(t).toISOString().replace('.000Z', 'Z');
      const d = days.get(iso);
      const v = d ? (d.gauge && d.level ? d.level.avg : d.quantity) : 0;
      if (v > max) max = v;
      out.push({ day: iso, value: v, has: !!d });
    }
    for (const b of out) {
      b.height = max > 0 ? Math.max(b.value > 0 ? 2 : 0, Math.round((b.value / max) * 100)) : 0;
      const unit = line && line.unit;
      b.title = dayFmt.format(new Date(b.day)) + ': ' + (b.has ? format(b.value, unit) + (line && line.gauge ? ' (media)' : '') : 'sin datos');
    }
    return out;
  }

  const HcUsage = {
    props: {
      month: { type: Array, default: () => [] }, // granularity=month lines
      days: { type: Array, default: () => [] }, // granularity=day lines
      from: { type: String, default: '' },
      showService: { type: Boolean, default: true },
    },
    computed: {
      list() { return cards(this.month, this.days, this.from); },
    },
    methods: {
      label, service, format, headline,
      hint(m) { return (METERS[m] && METERS[m].hint) || ''; },
      secondary(l) {
        if (!l.gauge || !l.level) return '';
        return 'Media ' + format(l.level.avg, l.unit) + ' · máximo ' + format(l.level.max, l.unit) +
          ' · ' + format(l.level.integral, l.level.integral_unit);
      },
    },
    template: `
      <div class="hc-usage">
        <div v-if="!list.length" class="hola-empty">
          <p class="hola-empty__title">Sin uso registrado</p>
          <p class="hola-empty__text">Todavía no hay consumo en este periodo. Los datos se actualizan cada pocos minutos.</p>
        </div>
        <div class="hc-usage__grid" v-else>
          <div class="hola-card hc-usage__card" v-for="c in list" :key="c.key">
            <div class="hola-card__body">
              <div class="hc-usage__head">
                <span class="hc-usage__label" :title="hint(c.line.meter)">{{ label(c.line.meter) }}</span>
                <span v-if="showService" class="hola-badge">{{ service(c.line.service) }}</span>
              </div>
              <div class="hc-usage__value">{{ format(headline(c.line), c.line.unit) }}</div>
              <div class="hc-usage__sub hola-small hola-muted">
                <template v-if="c.line.gauge">Ahora. {{ secondary(c.line) }}</template>
                <template v-else>En el periodo.</template>
              </div>
              <div class="hc-usage__bars" role="img" :aria-label="label(c.line.meter) + ', por día'">
                <span v-for="b in c.bars" :key="b.day" class="hc-usage__bar" :class="{'is-empty': !b.has}" :style="{height: b.height + '%'}" :title="b.title"></span>
              </div>
            </div>
          </div>
        </div>
      </div>`,
  };

  const CSS = `
    .hc-usage__grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: var(--hola-space-4); }
    .hc-usage__head { display: flex; align-items: center; justify-content: space-between; gap: var(--hola-space-2); }
    .hc-usage__label { font-weight: var(--hola-weight-semibold); color: var(--hola-color-text-muted); font-size: var(--hola-text-sm); }
    .hc-usage__value { font-size: var(--hola-text-xl); font-weight: var(--hola-weight-bold); margin: var(--hola-space-2) 0 var(--hola-space-1); font-variant-numeric: tabular-nums; }
    .hc-usage__sub { min-height: 1.2em; }
    .hc-usage__bars { display: flex; align-items: flex-end; gap: 2px; height: 40px; margin-top: var(--hola-space-3); border-bottom: 1px solid var(--hola-color-border); }
    .hc-usage__bar { flex: 1 1 0; min-width: 2px; background: var(--hola-color-primary); border-radius: 2px 2px 0 0; opacity: .85; }
    .hc-usage__bar.is-empty { background: transparent; }
  `;
  function installCSS() {
    if (document.getElementById('hc-usage-css')) return;
    const s = document.createElement('style');
    s.id = 'hc-usage-css';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  global.HcUsage = {
    component: HcUsage, installCSS, format, label, service, headline, bytes,
    monthName(iso) { const d = iso ? new Date(iso) : new Date(); return monthFmt.format(d); },
    time(iso) { const d = new Date(iso); return isNaN(d) ? '' : timeFmt.format(d); },
    // first day (UTC) of the month `back` months ago, RFC 3339
    monthStart(back) {
      const n = new Date();
      return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() - (back || 0), 1)).toISOString().replace('.000Z', 'Z');
    },
    monthEnd(back) {
      const n = new Date();
      return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() - (back || 0) + 1, 1)).toISOString().replace('.000Z', 'Z');
    },
  };
})(window);
