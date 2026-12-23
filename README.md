# HolaCloud Console

This is the console UI for the [hola.cloud](https://hola.cloud/) service.

It contains all the static files served from [console.hola.cloud](https://console.hola.cloud) plus some mock endpoints.

## How to run

As simple as:

```sh
make run
```

It will start the service on the default port (http://localhost:8080) and also will setup static dir to load changes from disk without recompile each time.

## Administration

`/xadmin/` is the administration of the platform: overview, projects, users, plans
and limits, usage and audit log (`statics/www/xadmin/`, no build step). It uses the
admin API of Glue, `/v1/admin/` on this same host, which only answers to platform
admins (`-admins`). The old `/admin.html` redirects to it.

```sh
node --test tests/*.cjs   # pure functions and texts of /xadmin/
```
