import { assertEquals, assertThrows } from "@std/assert";
import { ConfigError } from "../errors.ts";
import { type Env, publishableKey, secretKey } from "../keys.ts";

function env(values: Record<string, string>): Env {
  return new Map(Object.entries(values));
}

Deno.test("the new default key wins over the legacy one", function (): void {
  const get = env({
    SUPABASE_SECRET_KEYS: '{"default":"sb_secret_a"}',
    SUPABASE_SERVICE_ROLE_KEY: "legacy-secret",
    SUPABASE_PUBLISHABLE_KEYS: '{"default":"sb_publishable_a"}',
    SUPABASE_ANON_KEY: "legacy-anon",
  });
  assertEquals(secretKey(get), "sb_secret_a");
  assertEquals(publishableKey(get), "sb_publishable_a");
});

Deno.test("the legacy key covers a runtime without a new default key", function (): void {
  for (const dictionary of ["", "{}", '{"other":"x"}', '{"default":""}']) {
    const get = env({ SUPABASE_SECRET_KEYS: dictionary, SUPABASE_SERVICE_ROLE_KEY: "legacy" });
    assertEquals(secretKey(get), "legacy", dictionary);
  }
  assertEquals(publishableKey(env({ SUPABASE_ANON_KEY: "anon" })), "anon");
  assertEquals(secretKey(env({})), undefined);
});

Deno.test("a key dictionary that does not parse is a config error", function (): void {
  for (const dictionary of ["not json", "[]", '{"default":1}']) {
    assertThrows(() => secretKey(env({ SUPABASE_SECRET_KEYS: dictionary })), ConfigError);
  }
});
