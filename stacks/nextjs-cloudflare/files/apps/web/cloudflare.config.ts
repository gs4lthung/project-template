import { bindings, defineConfig, defineWorker } from "cf/config";

/** Postgres local (docker-compose.yml). Trên Cloudflare, Hyperdrive giữ pool tới DB thật. */
const LOCAL_DB = "postgres://app:app_local_only@localhost:54329/app";

export default defineConfig({
  worker: defineWorker({
    name: "app-web",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-11-28",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      // id thật lấy sau khi tạo: `cf hyperdrive create app-db --connection-string <url>`.
      HYPERDRIVE: bindings.hyperdrive({
        id: "00000000000000000000000000000000",
        dev: { connectionString: LOCAL_DB },
      }),
    },
  }),
});
