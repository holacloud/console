/* Texts of /xadmin/ (es only for now), grouped for i18n. Terms: glossary of
 * hola-ui (docs/glosario-es.md). A list is [singular, plural], see tn(). */
(function (global) {
  'use strict';
  const MESSAGES = {
    title: 'Administración',
    nav: { label: 'Secciones de administración', overview: 'Resumen', projects: 'Proyectos', users: 'Usuarios', portal: 'Portal', plans: 'Planes', usage: 'Uso', audit: 'Auditoría', store: 'Almacén interno', search: 'Búsqueda' },
    backups: {
      title: 'Copias de seguridad', hint: 'La fecha es la de la última copia buena.', server: 'Servidor {name}', names: { main: 'Servidor principal', 'control-plane': 'Almacén interno' },
      ok: 'Al día', failed: 'Ha fallado', late: 'Atrasada', never: 'Todavía no hay ninguna copia buena.',
      of: 'Copia de seguridad: {name}', lateText: 'No se está haciendo: hace demasiado de la última.', failedText: 'La copia del {date} ha fallado: {error}', lastGood: 'Última copia buena: {date}.',
    },
    store: {
      hint: 'El kvnode interno de la plataforma: de aquí leen todos los servidores los proyectos, dominios y claves. Solo lectura: los cambios se hacen en cada proyecto. Los secretos no se muestran.',
      ready: 'Al día', notReady: 'Sin conexión', readyText: 'Responde el Glue «{id}». Último contacto con el almacén hace {n} s.', notReadyText: 'El Glue «{id}» no recibe cambios del almacén. Sigue sirviendo con lo último que recibió.',
      lastError: 'Último error de sincronización ({date}): {error}', applyErrors: 'Registros que no se han podido leer desde que arrancó: {n}.',
      instances: 'Glues en marcha', instanceReady: 'Listo', instanceNotReady: 'No listo', seen: 'visto {date}', started: 'arrancó {date}',
      collections: 'Colecciones', collection: 'Colección', records: 'Registros', size: 'Tamaño', key: 'Clave', name: 'Nombre', version: 'Versión', value: 'Contenido',
      search: 'Buscar por clave o nombre', none: 'Ningún registro coincide.', empty: 'Sin registros.', notFound: 'Ese registro ya no existe.', openProject: 'Abrir el proyecto', hidden: '(oculto)', readOnly: 'Solo lectura',
      names: { 'cp.projects': 'Proyectos', 'cp.hosts': 'Dominios', 'cp.apikeys': 'Claves de API', 'cp.instances': 'Glues', 'cp.config': 'Configuración y secretos', 'cp.plans': 'Planes (copia)', 'cp.meta': 'Ajustes', 'cp.revocations': 'Sesiones revocadas', 'cp.certs': 'Certificados', 'cp.locks': 'Bloqueos' },
    },
    access: {
      signedOutTitle: 'Inicia sesión', signedOutText: 'La administración de la plataforma necesita una sesión de administrador.', login: 'Iniciar sesión',
      forbiddenTitle: 'No tienes acceso', forbiddenText: 'Esta sección es solo para administradores de la plataforma. Tu cuenta «{name}» no lo es.', backToConsole: 'Volver a la consola',
    },
    common: {
      loading: 'Cargando…', id: 'ID', created: 'Alta', updated: 'Actualizado', yes: 'Sí', no: 'No', none: '—', project: 'Proyecto', account: 'Cuenta', user: 'Usuario', plan: 'Plan', status: 'Estado',
      prev: 'Anterior', next: 'Siguiente', range: '{from}–{to} de {total}', refresh: 'Actualizar', retry: 'Reintentar', cancel: 'Cancelar', close: 'Cerrar', all: 'Todos', seeAll: 'Ver todo ({n})', seeLess: 'Ver menos', filter: 'Filtrar',
      partial: 'Algunos datos no se han podido leer: la lista puede estar incompleta.', by: 'Por {by}, el {date}.', reason: 'Motivo', system: 'sistema',
    },
    errors: {
      http: 'Error {status}: {message}', network: 'No se ha podido conectar con Glue.', noDetail: 'sin detalle',
      not_supported: 'El Glue desplegado todavía no tiene esta función: hay que actualizar glue2.',
      plans_unavailable: 'Este Glue no tiene planes.',
      usage_unavailable: 'Este Glue no mide el uso.', control_plane_off: 'Este Glue no usa el almacén interno.',
      portal_changed: 'La ficha ha cambiado desde que la abriste. Ya está actualizada: revísala antes de decidir.', portal_state: 'La ficha ya no está en un estado que admita esta acción.', portal_unavailable: 'Este Glue no tiene portal.',
      conflict: 'Otro cambio se ha aplicado a la vez y este no se ha guardado. Revisa el estado actual y vuelve a intentarlo.',
      cannot_ban_admin: 'No se puede bloquear a un administrador de la plataforma.', cannot_ban_self: 'No puedes bloquearte a ti mismo.',
      system_project: 'Los proyectos de sistema no admiten esta acción.', project_deleted: 'El proyecto está eliminado.', project_purged: 'Ya no se puede restaurar: se están borrando sus datos o ya se han borrado.',
      cleanup_incomplete: 'La acción se ha aplicado, pero la limpieza no ha terminado. Repítela para completarla.',
      confirmation_mismatch: 'La confirmación no coincide con el nombre.', reason_required: 'Escribe el motivo.', reason_too_long: 'El motivo admite 500 caracteres como máximo.',
      cross_origin: 'La petición no sale de la consola (origen distinto). Recarga la página.', origin_required: 'La petición no sale de la consola (falta el origen). Recarga la página.',
      project_not_empty: 'El proyecto no está vacío, así que no puede cambiar de servidor.', service_unavailable: 'Algún servicio no ha respondido, así que no se sabe si el proyecto está vacío. Prueba otra vez.', unknown_node: 'Ese servidor no existe.', project_moving: 'El proyecto se está moviendo a otro servidor. Espera a que termine o cancela el traslado.',
      invalid_expires: 'La caducidad tiene que ser una fecha futura.',
    },
    search: { label: 'Buscar proyectos y usuarios', placeholder: 'Proyecto, host, usuario o ID…', button: 'Buscar', title: 'Resultados de «{q}»', empty: 'Escribe algo en el buscador.', noProjects: 'Ningún proyecto coincide.', noUsers: 'Ningún usuario coincide.', more: 'Ver los {n} resultados' },
    overview: {
      live: 'Proyectos activos', suspended: 'Suspendidos', users: 'Usuarios', banned: 'Bloqueados', plans: 'Proyectos por plan',
      attention: 'Necesita atención', nothing: 'Nada pendiente: los servicios responden y ningún proyecto está cerca de sus límites.', checking: 'Comprobando servicios, límites y uso…', at: 'Comprobado el {date}.',
      services: 'Servicios', servicesHint: 'Glue pregunta a la API de cada servicio. «Responde» significa que contesta sin error, no que todas sus funciones estén bien.',
      up: 'responde', error: 'error {status}', down: 'no responde', ready: 'listo', notReady: 'no está listo', glueInstance: 'instancia {id}', ms: '{n} ms',
      restricted: 'Suspendidos y bloqueados', noRestricted: 'No hay proyectos suspendidos ni usuarios bloqueados.',
      raised: 'Límites ampliados', noRaised: 'Ningún proyecto tiene límites por encima de su plan.', raisedText: '{label}: {value} (el plan da {plan})', expires: 'Caduca el {date}', never: 'Sin caducidad',
      top: 'Quién más consume este mes', topHint: 'El proyecto con más consumo de cada medidor, sin contar los de sistema.', share: '{share} del total', noTop: 'Sin uso registrado este mes.',
      actions: 'Últimas acciones', noActions: 'Todavía no hay acciones registradas.',
    },
    servers: {
      title: 'Servidores', one: 'Servidor', main: 'principal', mainHint: 'Aquí está lo que comparten todos: usuarios, proyectos, config y las webs', isNew: 'recibe las cuentas nuevas', sendNew: 'Enviar aquí las cuentas nuevas',
      projects: ['{n} proyecto', '{n} proyectos'], unknown: '{n} en un servidor que Glue no conoce: sus peticiones fallan.',
      hint: 'Cada proyecto vive entero en un servidor. Sus dueños no lo ven.',
      dns: {
        direct: 'Las visitas de {host} entran directamente por este servidor.', creating: '{host}: preparando su registro DNS para que entre directamente.', deleting: '{host}: quitando su registro DNS.',
        blocked: '{host} sigue entrando por el servidor principal, así que va algo más lento: {problem}',
      },
      visitors: {
        title: 'De dónde entran', advised: 'Irían mejor en otro servidor', country: 'País', visitors: 'Visitantes', part: 'Parte', latency: 'Latencia',
        hint: 'Visitantes distintos de cada día, sumados, en los últimos {days} días. La latencia es la ida y vuelta medida hasta el servidor por el que entran. El país es aproximado y no se guarda ninguna dirección.',
        none: 'Todavía no se han contado visitas. Se cuentan las de personas y aplicaciones, sin robots.', noCountries: 'Falta la base de datos de países: no se está contando.', others: ['{n} país más', '{n} países más'], ms: '{n} ms',
        ready: 'Iría mejor en «{to}»: unos {ms} ms menos de media en cada ida y vuelta. Ganaría el {share} de sus visitantes.',
        later: 'Iría mejor en «{to}» (unos {ms} ms menos de media, para el {share} de sus visitantes), pero todavía no conviene moverlo: hoy sus visitas entran por otro servidor y tardarían más. Convendrá cuando «{to}» las reciba directamente.',
        laterShort: 'todavía no', together: ['Su cuenta tiene otro proyecto en «{node}»: conviene moverlos juntos.', 'Su cuenta tiene otros {n} proyectos en «{node}»: conviene moverlos juntos.'],
        move: 'Mover a «{to}»', source: 'Países: IP Geolocation by DB-IP', fresh: 'datos del {date}',
      },
      newDialog: { title: '¿Enviar las cuentas nuevas a «{name}»?', text: 'Afecta a quien todavía no tiene proyectos. Los demás siguen creándolos en el servidor donde ya tienen los suyos, y los proyectos que ya existen no se mueven.', confirm: 'Enviar aquí las cuentas nuevas', done: 'Las cuentas nuevas empezarán en «{name}».' },
      move: {
        button: 'Mover', title: 'Mover «{name}» a otro servidor', label: 'Servidor nuevo', confirm: 'Mover el proyecto', noop: '«{name}» ya estaba en «{server}».',
        text: 'Se lleva todo: aplicaciones, volúmenes, bases de datos, archivos, lambdas, colas y logs. Sus direcciones y claves no cambian.',
        stop: 'El proyecto queda parado mientras se copia: desde unos segundos hasta varios minutos, según lo que ocupe. Sus visitantes ven un aviso de mantenimiento. Si algo falla, vuelve a funcionar donde estaba.',
        limits: 'Los límites de la cuenta se cuentan por separado en cada servidor.',
        force: 'Moverlo aunque las claves propias de sus bases de datos dejen de funcionar', forceHint: 'Las claves del proyecto siguen funcionando.',
        started: '«{name}» se está moviendo a «{server}».',
        badge: 'moviéndose', now: 'Moviéndose a «{server}»', step: 'Copiando: {service}. Empezó el {date}. El proyecto está parado.', waiting: 'Terminando lo que tenía a medias. El proyecto está parado.',
        cancel: 'Cancelar el traslado', cancelTitle: '¿Cancelar el traslado de «{name}»?', cancelText: 'El proyecto vuelve a funcionar donde estaba. Lo copiado se borra.', cancelled: 'Traslado cancelado: «{name}» sigue en su servidor.',
        failed: 'El último traslado a «{server}», del {date}, no se hizo. El proyecto sigue donde estaba.', reason: 'Motivo: {error}', keys: 'tiene bases de datos con claves propias, que solo funcionan en el servidor principal.',
        old: 'Copia antigua en «{server}» hasta el {date}. No se usa ni se cobra.', cleaning: 'Borrando lo que quedó en «{server}».',
      },
    },
    attention: {
      danger: 'grave', warning: 'revisar', info: 'aviso',
      unchecked: 'No se ha podido comprobar: {source}. {error}',
      sources: { portal: 'el portal', health: 'el estado de los servicios', limits: 'los límites de los proyectos', outliers: 'el uso', overview: 'el estado de proyectos y usuarios', backups: 'las copias de seguridad', quotas: 'las cuotas mensuales', users: 'los usuarios', plans: 'los planes', audit: 'la auditoría' },
      source: '{service} no ha dado su consumo, así que no se sabe quién está cerca de sus límites ({detail}).',
      glue: 'Glue no está listo: {check} ({detail}).', service: 'El servicio «{service}» falla: {detail}.',
      over: 'por encima del límite', near: 'al límite o cerca', quota: 'cuota mensual (hoy no corta nada)',
      rowText: '{label}: {used} de {limit}',
      leftover: { deleted: 'Proyecto eliminado con {n} en marcha en {service}.', unknown: 'Proyecto que Glue no conoce, con {n} en marcha en {service}.', suspended: 'Proyecto suspendido con {n} todavía en marcha en {service}.', resume_failed: 'Proyecto reactivado con {n} de {service} que no han vuelto a arrancar.' },
      apps: ['{n} aplicación', '{n} aplicaciones'],
      spike: '{meter}: {value} el {day}, frente a una media diaria de {average}.', spikeNew: '{meter}: {value} el {day}, sin uso los 7 días anteriores.',
      expiring: '{label} vuelve al plan el {date}.',
      account: 'cuenta', projects: 'Proyectos: {list}', adjust: 'Ver límites', open: 'Abrir', usage: 'Ver el uso',
    },
    users: {
      search: 'Buscar usuarios', searchPlaceholder: 'Nick o ID', projects: 'Proyectos', lastLogin: 'Último acceso', none: 'Ningún usuario coincide.', state: 'Estado', banned: 'Bloqueados', active: 'Sin bloquear',
      unregistered: 'sin registro', unregisteredHint: 'Es propietario de proyectos, pero no tiene ficha de usuario', admin: 'administrador', isBanned: 'bloqueado',
      email: 'Correo', providers: 'Acceso con', activeSessions: 'Sesiones activas', owned: 'Proyectos', notFound: 'Este usuario no existe.',
      bannedTitle: 'Usuario bloqueado.', bannedEffects: 'No puede iniciar sesión y Glue rechaza sus claves de API. Sus proyectos siguen activos.',
    },
    projects: {
      search: 'Buscar proyectos', searchPlaceholder: 'Nombre, ID, host o propietario', state: 'Estado', live: 'Activos', suspended: 'Suspendidos', deleted: 'Eliminados', system: 'De sistema',
      owners: 'Propietarios', hosts: 'Hosts', apiKeys: 'Claves de API', none: 'Ningún proyecto coincide.', auth: 'Inicio de sesión activo', apiKeysEnabled: 'Claves de API activas',
      isSuspended: 'suspendido', isDeleted: 'eliminado', raised: ['{n} límite ampliado', '{n} límites ampliados'], notFound: 'Este proyecto no existe.', jump: 'Ir a',
      suspendedTitle: 'Proyecto suspendido.', suspendedEffects: 'Sus hosts responden 503, Glue rechaza sus claves de API y los propietarios solo pueden consultarlo. Run mantiene detenidas sus aplicaciones hasta que lo reactives.',
      suspendedApps: ['{n} aplicación detenida por la suspensión.', '{n} aplicaciones detenidas por la suspensión.'], suspendedActive: ['{n} aplicación sigue en marcha. Run la detiene en menos de un minuto; si no, comprueba que Run esté actualizado y pueda consultar a Glue.', '{n} aplicaciones siguen en marcha. Run las detiene en menos de un minuto; si no, comprueba que Run esté actualizado y pueda consultar a Glue.'],
      resumeFailed: ['{n} aplicación no ha vuelto a arrancar desde que se reactivó el proyecto. El motivo está en sus despliegues, en Run.', '{n} aplicaciones no han vuelto a arrancar desde que se reactivó el proyecto. El motivo está en sus despliegues, en Run.'],
      deletedTitle: 'Proyecto eliminado.', deletedStates: {
        restorable: 'No funciona ni admite sus claves de API, y Run mantiene detenidas sus aplicaciones. Conserva todos sus datos, así que se puede restaurar.',
        purging: 'Se están borrando sus datos definitivamente y ya no se puede restaurar. Si un servicio falla, Glue lo reintenta cada hora.',
        purged: 'Sus datos se han borrado definitivamente. Solo queda esta ficha, para la facturación y la auditoría.',
      },
      purgeAt: 'El {date} se borrarán todos sus datos definitivamente.', deletedByOwner: 'Lo eliminó su propietario ({by}) el {date}.', deletedByAdmin: 'Lo eliminó la administración ({by}) el {date}. El propietario no puede restaurarlo.',
      billedTo: 'cuenta',
    },
    plan: {
      title: 'Plan y límites', change: 'Cambiar plan', raise: 'Ampliar límites', unlimited: 'Proyecto de sistema: no tiene límites.',
      source: { project: 'asignado a este proyecto', account: 'el de la cuenta «{account}»', default: 'el plan por defecto: ni el proyecto ni la cuenta tienen otro' },
      accountSource: { account: 'asignado a la cuenta', default: 'el plan por defecto' },
      limit: 'Límite', used: 'En uso', inForce: 'Límite en vigor', planGives: 'El plan da {plan}', noEffect: 'Ampliación a {value} sin efecto: el plan ya da lo mismo o más.', ownPlans: 'Todos sus proyectos tienen plan propio: estos límites no se les aplican.', perAccount: 'Suma de todos los proyectos de la cuenta', perApp: 'Por aplicación (la que más usa)', perProject: 'De este proyecto',
      own: '{n} en este proyecto', unknown: 'sin datos', raised: 'ampliado', expired: 'ampliación caducada el {date}', edit: 'Editar', raiseOne: 'Ampliar', reset: 'Volver al plan',
      level: { over: 'superado', full: 'al límite', near: 'cerca' }, overHint: 'Lo que ya hay por encima del límite sigue funcionando, pero no puede crecer.',
      noConsumption: 'No se sabe cuánto se usa: {detail}', enforced: 'Los cambios se aplican en un minuto como máximo.',
      quotas: 'Cuotas mensuales del plan', quotasHint: 'Son informativas: hoy ningún servicio corta al superarlas. Cuentan todos los proyectos de la cuenta.', quota: 'Cuota', quotaUsed: 'Este mes', quotaOwn: 'De este proyecto', notMeasured: 'sin medidor',
      accountHint: 'El plan de la cuenta vale para todos sus proyectos, salvo los que tienen uno propio.', projectPlan: 'Plan del proyecto', ownPlan: 'propio',
      dialog: {
        titleProject: 'Cambiar el plan de «{name}»', titleUser: 'Cambiar el plan de la cuenta «{name}»', label: 'Plan', current: '(actual)',
        inherit: 'El de la cuenta: {plan}', inheritDefault: 'El plan por defecto: {plan}',
        effects: 'Qué cambia', same: 'Los límites que se aplican no cambian.', over: 'Quedará por encima del nuevo límite: {list}. Nada se detiene, pero no podrá crecer hasta bajar.',
        account: ['Afecta a {n} proyecto de la cuenta.', 'Afecta a {n} proyectos de la cuenta.'], keeps: ['{n} proyecto tiene plan propio y no cambia.', '{n} proyectos tienen plan propio y no cambian.'],
        raisedStay: 'Los límites ampliados del proyecto se mantienen mientras den más que el plan.', confirm: 'Cambiar plan', choose: 'Elige un plan distinto del actual.',
        done: 'Plan de «{name}» cambiado a {plan}.', noop: 'El plan de «{name}» ya era ese: no ha cambiado nada.',
      },
      raiseDialog: {
        title: 'Ampliar límites de «{name}»', intro: 'El plan {plan} no cambia: estos valores sustituyen a los suyos solo en este proyecto. Escribe solo los que quieras ampliar; vaciar uno ampliado lo devuelve al plan.',
        accountGroup: 'Para el total de la cuenta', accountHint: 'Se compara con la suma de todos los proyectos de la cuenta, pero la ampliación solo vale al crear o ampliar aplicaciones de este proyecto.',
        appGroup: 'Por aplicación', projectGroup: 'Datos de este proyecto', more: 'Más límites', gives: 'El plan da {plan}', nowRaised: 'ahora {value}', used: 'en uso {used}', noLimit: 'Sin límite',
        expiry: 'Caducidad', expiryHint: 'Vale para los límites que cambies ahora. Al caducar se vuelve al plan: lo que ya esté creado sigue funcionando, pero no puede crecer.',
        expiryOptions: { never: 'Sin caducidad', 7: 'Dentro de 7 días', 30: 'Dentro de 30 días', 90: 'Dentro de 90 días', date: 'Hasta una fecha…' }, date: 'Último día',
        summary: 'Qué cambia', until: 'hasta el {date}', forever: 'sin caducidad', back: 'vuelve al plan', nothing: 'Todavía no has cambiado ningún límite.',
        useless: 'Aunque amplíes «{app}», «{total}» ({value}) lo seguirá impidiendo. Amplía también ese.', max: 'El máximo es {max}.', above: 'Tiene que ser mayor que lo que da el plan ({plan}).', invalid: 'Escribe un número mayor que cero.',
        confirm: 'Guardar límites', done: 'Límites de «{name}» guardados.', noop: 'No ha cambiado nada: los límites de «{name}» ya eran esos.',
      },
      resetDialog: { title: '¿Devolver al plan «{label}»?', text: 'El límite pasa de {from} a {to} en «{name}». Lo que ya esté por encima sigue funcionando, pero no puede crecer.', confirm: 'Volver al plan', done: '«{label}» vuelve a lo que da el plan en «{name}».' },
    },
    plans: {
      title: 'Planes', hint: 'Qué da cada plan. Aquí se asignan; los valores se cambian en el catálogo de Glue (opción -plans.catalog), no desde esta página.',
      enforced: 'Límites que se aplican', quotas: 'Cuotas mensuales (informativas)', others: 'Límites del catálogo que todavía no aplica ningún servicio', projects: 'Proyectos', default: 'por defecto',
    },
    routers: { title: 'Hosts y routers', type: 'Tipo', hosts: 'Hosts', paths: 'Rutas', target: 'Destino', headers: 'Cabeceras', unverified: 'sin verificar', in: 'entrada', out: 'salida', none: 'Sin routers.', hint: 'Solo se muestran los nombres de las cabeceras y el destino sin credenciales.' },
    keys: { title: 'Claves de API', name: 'Nombre', owner: 'Creada por', secrets: 'Secretos', hostRules: 'Reglas de host', count: '{active} activos · {revoked} revocados', none: 'Sin claves de API.', hint: 'Nunca se muestran la clave ni los secretos: solo sus datos.' },
    config: { title: 'Configuración', none: 'Sin claves de configuración.', unavailable: 'No disponible en este Glue.', secrets: 'Secretos', noSecrets: 'Sin secretos.', hidden: 'valor oculto' },
    resources: {
      title: 'Recursos por servicio', loading: 'Consultando los servicios…', hint: 'Glue pregunta a cada servicio; si alguno falla, el resto se muestra igualmente.', noServices: 'No hay servicios de plataforma configurados.',
      unsupported: 'Este servicio todavía no informa de sus recursos.', failed: 'El servicio no ha respondido: {error}', truncated: 'lista incompleta', empty: 'Sin recursos en este servicio.',
      showAll: 'Ver los {n} recursos', kind: 'Tipo', name: 'Nombre', details: 'Detalles', size: 'Tamaño', open: 'Abrir', in: 'en', status: { ok: 'responde', unsupported: 'no disponible', error: 'error' },
    },
    actions: {
      reasonLabel: 'Motivo', reasonHint: 'Obligatorio. Queda en la auditoría; no escribas secretos.', reasonRequired: 'Escribe el motivo.', confirmLabel: 'Escribe «{name}» para confirmar', confirmMismatch: 'No coincide con el nombre.', working: 'Aplicando…',
      adminsProtected: 'No se puede bloquear a un administrador de la plataforma ni a ti mismo.', systemProtected: 'Los proyectos de sistema no se pueden suspender ni eliminar.',
      suspend: { button: 'Suspender', title: '¿Suspender el proyecto «{name}»?', confirm: 'Suspender', text: 'Sus hosts responderán 503, Glue rechazará sus claves de API y credenciales, y los propietarios solo podrán consultarlo. Sus aplicaciones de Run se detendrán: dejan de gastar CPU y memoria, pero conservan sus datos y su sitio en el plan. Puedes reactivarlo en cualquier momento y volverán las que estaban en marcha.', done: 'Proyecto «{name}» suspendido.', noop: 'El proyecto «{name}» ya estaba suspendido.' },
      resume: { button: 'Reactivar', title: '¿Reactivar el proyecto «{name}»?', confirm: 'Reactivar', text: 'Sus hosts, claves de API y credenciales volverán a funcionar. Arrancarán las aplicaciones de Run que estaban en marcha al suspenderlo; las que había detenido su propietario seguirán detenidas.', done: 'Proyecto «{name}» reactivado.', noop: 'El proyecto «{name}» no estaba suspendido.' },
      restart: { button: 'Volver a arrancarlas', title: '¿Volver a arrancar las aplicaciones de «{name}»?', confirm: 'Volver a arrancarlas', text: 'Run vuelve a intentar arrancar las aplicaciones que no arrancaron al reactivar el proyecto, con la versión y la configuración que tenían.', done: 'Proyecto «{name}» reactivado.', noop: 'Reintento hecho en «{name}».' },
      apps: {
        stopped: ['{n} aplicación detenida', '{n} aplicaciones detenidas'], started: ['{n} aplicación arrancada', '{n} aplicaciones arrancadas'],
        stopping: ['{n} aplicación se está deteniendo todavía', '{n} aplicaciones se están deteniendo todavía'], starting: ['{n} aplicación está arrancando todavía', '{n} aplicaciones están arrancando todavía'],
        notStopped: ['{n} aplicación no se ha podido detener y Run lo reintenta', '{n} aplicaciones no se han podido detener y Run lo reintenta'], notStarted: ['{n} aplicación no ha arrancado y Run lo reintenta', '{n} aplicaciones no han arrancado y Run lo reintenta'],
        noneStopped: 'no tenía aplicaciones en marcha', noneStarted: 'no había aplicaciones que arrancar',
        unsupported: 'esta versión de Run no detiene las aplicaciones en este caso, así que siguen en marcha',
        error: 'Run no ha confirmado qué ha pasado con las aplicaciones ({error}); aplicará el cambio por su cuenta en cuanto pueda',
        all: 'Run: {list}.',
      },
      delete: { button: 'Eliminar', title: '¿Eliminar el proyecto «{name}»?', confirm: 'Eliminar', text: 'Sus hosts y claves de API dejan de funcionar y se detienen sus aplicaciones de Run. Sus datos se conservan un tiempo: hasta la fecha que verás en su ficha, cualquier administrador puede restaurarlo. Su propietario, no.', done: 'Proyecto «{name}» eliminado.', noop: 'El proyecto «{name}» ya estaba eliminado.' },
      restore: { button: 'Restaurar', title: '¿Restaurar el proyecto «{name}»?', confirm: 'Restaurar', text: 'Vuelve como estaba: datos, hosts, claves de API y las aplicaciones de Run que tenía en marcha. Si otro proyecto usa ya alguno de sus dominios, ese dominio no se recupera.', done: 'Proyecto «{name}» restaurado.', noop: 'El proyecto «{name}» no estaba eliminado.' },
      lostHosts: 'Vuelve sin estos dominios, que ya usa otro proyecto: {hosts}.',
      resources: 'Lo que tiene en los servicios se conserva hasta el borrado definitivo:', uncounted: 'no ha respondido', unsupported: 'no informa de sus recursos', noCounts: 'No hay recuentos de recursos.', stopFirst: 'Run detendrá {n} en marcha.',
      sessionsCount: ['{n} sesión cerrada', '{n} sesiones cerradas'],
      ban: { button: 'Bloquear usuario', title: '¿Bloquear al usuario «{name}»?', confirm: 'Bloquear', text: 'Se cerrarán todas sus sesiones, no podrá iniciar sesión y Glue rechazará las claves de API que haya creado. Sus proyectos siguen activos: suspéndelos aparte si hace falta. Puedes desbloquearlo en cualquier momento.', done: 'Usuario «{name}» bloqueado: {sessions}.', noop: 'El usuario «{name}» ya estaba bloqueado.' },
      unban: { button: 'Desbloquear usuario', title: '¿Desbloquear al usuario «{name}»?', confirm: 'Desbloquear', text: 'Podrá volver a iniciar sesión y sus claves de API volverán a funcionar. Las sesiones cerradas no se recuperan.', done: 'Usuario «{name}» desbloqueado.', noop: 'El usuario «{name}» no estaba bloqueado.' },
    },
    usage: {
      platform: 'Uso de la plataforma', project: 'Uso de «{name}»', user: 'Uso de la cuenta «{name}»', hint: 'Por mes en hora UTC. La cuenta es la del primer propietario de cada proyecto.', month: 'Mes', asOf: 'Datos del {date}.',
      open: 'Ver el uso', openProject: 'Ver el proyecto', openUser: 'Ver el usuario', billed: 'Proyectos de la cuenta', withUsage: 'Proyectos con uso', shared: 'Proyectos compartidos', sharedHint: 'Tiene acceso a estos proyectos, pero cuentan para otra cuenta.',
      columnsHint: 'Almacenamiento: la última medición de cada servicio, sumada.', none: 'Sin uso registrado.', sort: 'Ordenar por {name}',
    },
    portal: {
      hint: 'Los proyectos cuyos dueños han pedido aparecer en el portal público. La primera vez hay que aprobarlos; los cambios posteriores se publican solos y quedan aquí para revisar.', site: 'Abrir el portal', open: 'Revisar', none: 'No hay fichas en este apartado.', visitors: 'Visitantes: {week} en 7 días, {month} en 30', states: 'Fichas',
      groups: { review: 'Por revisar', published: 'Publicadas', withdrawn: 'Sin publicar', all: 'Todas' },
      status: { pending: 'pendiente', approved: 'aprobada', rejected: 'rechazada', hidden: 'retirada' },
      changed: 'ha cambiado', featured: 'destacada', off: 'desactivada por el dueño', invisible: 'Está aprobada, pero no se ve: el proyecto está suspendido o ya no tiene ese dominio.',
      noImages: 'Sin imágenes', noAuthor: 'Sin autor', updated: 'Cambiada el {date}', reports: 'Denuncias', reason: 'Motivo que ve el dueño',
      actions: { approve: 'Publicar', reject: 'Rechazar', hide: 'Retirar', review: 'Marcar como revisada', feature: 'Destacar', unfeature: 'Quitar de destacados' },
      done: { approve: '«{name}» está aprobado.', reject: '«{name}» se ha rechazado.', hide: '«{name}» se ha retirado del portal.', review: '«{name}» está revisado.', feature: '«{name}» está destacado. El portal muestra los 3 últimos.', unfeature: '«{name}» ya no está destacado.' },
      dialog: { reject: '¿Rechazar la ficha de «{name}»?', rejectText: 'No se publicará. El dueño puede corregirla y volver a enviarla.', hide: '¿Retirar «{name}» del portal?', hideText: 'Dejará de verse, y el dueño no podrá volver a publicarla: solo un administrador. El proyecto sigue funcionando.', reasonHint: 'Obligatorio. El dueño lo verá en su proyecto y queda en la auditoría.' },
      reasons: { scam: 'engaño o suplantación', illegal: 'ilegal o dañino', broken: 'no funciona', other: 'otro motivo' },
      categories: { games: 'Juegos', tools: 'Herramientas', productivity: 'Productividad', education: 'Educación', music: 'Música y audio', art: 'Arte y diseño', data: 'Datos', ai: 'IA', dev: 'Desarrollo', social: 'Social', business: 'Negocios', other: 'Otros' },
      attention: { reported: ['{n} proyecto denunciado', '{n} proyectos denunciados'], pending: ['{n} ficha espera tu aprobación', '{n} fichas esperan tu aprobación'], changed: ['{n} ficha publicada ha cambiado', '{n} fichas publicadas han cambiado'] },
    },
    audit: {
      title: 'Auditoría', hint: 'Quién consultó o cambió qué, y cuándo. Lo más reciente primero.', open: 'Ver la auditoría', target: 'Proyecto o usuario', targetPlaceholder: 'ID de proyecto o de usuario', actor: 'Administrador', actorPlaceholder: 'ID del administrador', action: 'Acción',
      changes: 'Solo cambios', all: 'Cambios y consultas', when: 'Fecha', result: 'Resultado', details: 'Detalles', none: 'No hay entradas.', more: 'Ver más', platform: 'Toda la plataforma', requestId: 'ID de la petición',
      results: { ok: 'hecho', noop: 'sin cambios', error: 'error' },
      actions: {
        'project.suspend': 'Suspensión', 'project.resume': 'Reactivación', 'project.delete': 'Eliminación', 'project.restore': 'Restauración', 'project.purge': 'Borrado definitivo', 'project.node': 'Cambio de servidor', 'project.move': 'Traslado: inicio', 'project.move_cancel': 'Traslado: cancelación', 'project.moved': 'Traslado: resultado', 'node.new_projects': 'Servidor de las cuentas nuevas', 'project.plan': 'Cambio de plan', 'project.limits': 'Cambio de límites',
        'portal.approve': 'Portal: publicación', 'portal.reject': 'Portal: rechazo', 'portal.hide': 'Portal: retirada', 'portal.review': 'Portal: revisión', 'portal.feature': 'Portal: destacado', 'portal.unfeature': 'Portal: quitar de destacados',
        'user.ban': 'Bloqueo', 'user.unban': 'Desbloqueo', 'user.plan': 'Cambio de plan de la cuenta',
        'user.view': 'Consulta de usuario', 'project.view': 'Consulta de proyecto', 'project.resources.view': 'Consulta de recursos', 'usage.view': 'Consulta de uso', 'control_plane.view': 'Consulta del almacén interno',
      },
      fields: { revoked_keys: 'claves revocadas', released_hosts: 'hosts liberados', lost_hosts: 'dominios que ya usa otro proyecto', closed_sessions: 'sesiones cerradas', apps: 'aplicaciones de Run', apps_stopped: 'detenidas', apps_started: 'arrancadas', apps_pending: 'pendientes', apps_failed: 'con fallo', apps_error: 'error de Run', service: 'servicio', collection: 'colección', granularity: 'detalle', from: 'desde', to: 'a', projects: 'proyectos', assigned: 'asignado', expires: 'caduca' },
      planChange: 'plan: {from} → {to}', appsStatus: { ok: 'aplicado', unsupported: 'Run no lo admite todavía', error: 'sin respuesta' },
    },
  };

  function find(key) {
    // keys with dots (audit actions) are looked up whole at the last level
    const parts = key.split('.');
    let o = MESSAGES;
    for (let i = 0; i < parts.length; i++) {
      if (o === undefined || o === null) return undefined;
      const rest = parts.slice(i).join('.');
      if (Object.prototype.hasOwnProperty.call(o, rest)) return o[rest];
      o = Object.prototype.hasOwnProperty.call(o, parts[i]) ? o[parts[i]] : undefined;
    }
    return o;
  }
  const fill = (s, vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : s);
  function t(key, vars) {
    const v = find(key);
    return typeof v === 'string' ? fill(v, vars) : key;
  }
  // plural: [one, other]
  function tn(key, n, vars) {
    const v = find(key);
    return Array.isArray(v) ? fill(v[n === 1 ? 0 : 1], Object.assign({ n: XaLib.number(n) }, vars)) : key;
  }
  // like t, but '' when the key does not exist
  t.maybe = (key) => { const v = find(key); return typeof v === 'string' ? v : ''; };
  global.XaTexts = { t, tn };
})(window);
