import { CTY_URL, fetchCty } from "../_shared/cty.ts";
import { createServiceClient } from "../_shared/db.ts";
import { handleImportCty } from "../_shared/handlers/import_cty.ts";
import { secretKey } from "../_shared/keys.ts";

// cty.dat from its default URL.
function downloadCty(): Promise<string> {
  return fetchCty(CTY_URL);
}

async function handler(req: Request): Promise<Response> {
  return await handleImportCty(req, {
    serviceRoleKey: secretKey(Deno.env),
    cronSecret: Deno.env.get("LONGLINES_CRON_SECRET"),
    db: createServiceClient,
    fetchCty: downloadCty,
  });
}

Deno.serve(handler);
