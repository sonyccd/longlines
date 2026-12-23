// The project's API keys as the Edge runtime provides them. The new keys (sb_secret_,
// sb_publishable_) arrive as JSON objects keyed by key name; SUPABASE_SERVICE_ROLE_KEY and
// SUPABASE_ANON_KEY hold the legacy JWT keys, which stop working once they are deactivated
// (issue #300). The new key named "default" wins; the legacy one covers a project (or a local
// stack) without it.

import { z } from "zod";
import { ConfigError } from "./errors.ts";

/** Deno.env, injected so tests need no environment. */
export interface Env {
  get(name: string): string | undefined;
}

const keysSchema: z.ZodType<Record<string, string>> = z.record(z.string(), z.string());

function apiKey(env: Env, dictionary: string, legacy: string): string | undefined {
  const raw = env.get(dictionary);
  if (raw !== undefined && raw !== "") {
    const key = parseKeys(raw, dictionary)["default"];
    if (key !== undefined && key !== "") {
      return key;
    }
  }
  return env.get(legacy);
}

function parseKeys(raw: string, dictionary: string): Record<string, string> {
  const keys = keysSchema.safeParse(parseJsonOrNull(raw));
  if (!keys.success) {
    // No cause: a parse error can quote the text, which holds keys.
    throw new ConfigError(`${dictionary} is not a JSON object of keys`, { cause: undefined });
  }
  return keys.data;
}

/** JSON.parse, with null for text that is not JSON (JSON has no non-throwing parse). */
function parseJsonOrNull(text: string): unknown {
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed;
  } catch (error) {
    if (error instanceof SyntaxError) {
      return null;
    }
    throw error;
  }
}

/** The key that bypasses row level security, or undefined when the runtime has none. */
export function secretKey(env: Env): string | undefined {
  return apiKey(env, "SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
}

/** The key a signed-out client uses, or undefined when the runtime has none. */
export function publishableKey(env: Env): string | undefined {
  return apiKey(env, "SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
}
