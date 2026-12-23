import { archiveS3Config, createArchiveStore } from "../_shared/archive_store.ts";
import { createServiceClient } from "../_shared/db.ts";
import { handleArchive } from "../_shared/handlers/archive.ts";
import type { ArchiveStore } from "../_shared/types.ts";
import { secretKey } from "../_shared/keys.ts";

function store(): ArchiveStore {
  return createArchiveStore(archiveS3Config((name) => Deno.env.get(name)));
}

async function handler(req: Request): Promise<Response> {
  return await handleArchive(req, {
    serviceRoleKey: secretKey(Deno.env),
    cronSecret: Deno.env.get("LONGLINES_CRON_SECRET"),
    db: createServiceClient,
    store,
  }, new Date());
}

Deno.serve(handler);
