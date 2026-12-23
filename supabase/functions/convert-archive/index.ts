import { archiveS3Config, createArchiveObjectStore } from "../_shared/archive_store.ts";
import { createServiceClient } from "../_shared/db.ts";
import { handleConvertArchive } from "../_shared/handlers/convert_archive.ts";
import type { ArchiveObjectStore } from "../_shared/types.ts";
import { secretKey } from "../_shared/keys.ts";

function store(): ArchiveObjectStore {
  return createArchiveObjectStore(archiveS3Config((name) => Deno.env.get(name)));
}

async function handler(req: Request): Promise<Response> {
  return await handleConvertArchive(req, {
    serviceRoleKey: secretKey(Deno.env),
    db: createServiceClient,
    store,
  });
}

Deno.serve(handler);
