import type { SupabaseClient, User } from "@supabase/supabase-js";
import { bearerToken } from "./bearer.ts";

export { bearerToken };

/** The header pg_cron's cron_call_function sends the cron secret in (20261029000500). */
export const CRON_SECRET_HEADER = "x-cron-secret";

/**
 * True when the request comes from the service role or from pg_cron: its x-cron-secret header
 * equals cronSecret (the functions' LONGLINES_CRON_SECRET, also in Vault), or its apikey header
 * or bearer equals the runtime's secret key (keys.ts). Nothing here reads a JWT's claims, so it
 * holds with verify_jwt = false. An unset or empty secret never matches.
 */
export async function isServiceRole(
  req: Request,
  serviceKey: string | undefined,
  cronSecret: string | undefined,
): Promise<boolean> {
  return await matches(req.headers.get(CRON_SECRET_HEADER), cronSecret) ||
    await matches(req.headers.get("apikey"), serviceKey) ||
    await matches(bearerToken(req), serviceKey);
}

/** Constant time, and false when either side is missing or empty. */
async function matches(provided: string | null, expected: string | undefined): Promise<boolean> {
  if (provided === null || provided === "" || expected === undefined || expected === "") {
    return false;
  }
  return await secretsMatch(provided, expected);
}

/** The user behind the request's bearer token, verified with the Auth server, or null. */
export async function userFromRequest(req: Request, admin: SupabaseClient): Promise<User | null> {
  const token = bearerToken(req);
  if (token === null || token === "") {
    return null;
  }
  const result = await admin.auth.getUser(token);
  if (result.error !== null) {
    return null;
  }
  return result.data.user;
}

/** Compare two secrets in time independent of where they differ. */
export async function secretsMatch(provided: string, expected: string): Promise<boolean> {
  async function digest(s: string): Promise<Uint8Array> {
    return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  }
  const digests = await Promise.all([digest(provided), digest(expected)]);
  const a = digests[0];
  const b = digests[1];
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    let left = a[i];
    if (left === undefined) {
      left = 0;
    }
    let right = b[i];
    if (right === undefined) {
      right = 0;
    }
    diff |= left ^ right;
  }
  return diff === 0;
}
