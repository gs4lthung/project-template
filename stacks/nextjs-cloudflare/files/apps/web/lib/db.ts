import { env } from "cloudflare:workers";
import { createDb, type Db } from "@app/db";
import { cache } from "react";

/** Mỗi request một client từ Hyperdrive (Hyperdrive giữ pool thật); cache() để cả request dùng chung một client. */
export const getDb = cache((): Db => createDb(env.HYPERDRIVE.connectionString));
