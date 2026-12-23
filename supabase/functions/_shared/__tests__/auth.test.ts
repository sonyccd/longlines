import { assertEquals } from "@std/assert";
import { bearerToken, CRON_SECRET_HEADER, isServiceRole } from "../auth.ts";

Deno.test("bearerToken extracts the token from the Authorization header", function (): void {
  const req = new Request("http://x/", { headers: { Authorization: "Bearer abc.def.ghi" } });
  assertEquals(bearerToken(req), "abc.def.ghi");
});

Deno.test("bearerToken returns null when the header is missing or malformed", function (): void {
  assertEquals(bearerToken(new Request("http://x/")), null);
  assertEquals(
    bearerToken(new Request("http://x/", { headers: { Authorization: "Basic xyz" } })),
    null,
  );
  assertEquals(
    bearerToken(new Request("http://x/", { headers: { Authorization: "Bearer " } })),
    null,
  );
});

/** An unsigned JWT-shaped token claiming a role, which nothing may trust. */
const FORGED = `h.${btoa(JSON.stringify({ role: "service_role" }))}.s`;

function withHeaders(headers: Record<string, string>): Request {
  return new Request("http://x/", { headers });
}

/** A request as cron_call_function sends it: the anon JWT as the bearer, plus the cron secret. */
function fromCron(secret: string | undefined): Request {
  const headers: Record<string, string> = { Authorization: "Bearer anon.jwt.token" };
  if (secret !== undefined) {
    headers[CRON_SECRET_HEADER] = secret;
  }
  return withHeaders(headers);
}

Deno.test("isServiceRole accepts the runtime key as bearer or apikey", async function () {
  const bearer: Record<string, string> = { Authorization: "Bearer sb_secret_abc" };
  const apikey: Record<string, string> = { apikey: "sb_secret_abc" };
  for (const headers of [bearer, apikey]) {
    assertEquals(await isServiceRole(withHeaders(headers), "sb_secret_abc", undefined), true);
  }
});

Deno.test("isServiceRole never trusts a JWT's role claim", async function () {
  const req = withHeaders({ Authorization: `Bearer ${FORGED}`, apikey: FORGED });
  assertEquals(await isServiceRole(req, "sb_secret_abc", "cron"), false);
  assertEquals(await isServiceRole(req, undefined, undefined), false);
});

Deno.test("isServiceRole refuses other keys, empty secrets and no headers", async function () {
  const other = withHeaders({ Authorization: "Bearer sb_secret_other", apikey: "other" });
  assertEquals(await isServiceRole(other, "sb_secret_abc", undefined), false);
  assertEquals(await isServiceRole(withHeaders({}), "sb_secret_abc", "cron"), false);
  assertEquals(await isServiceRole(withHeaders({ apikey: "" }), "", ""), false);
});

Deno.test("isServiceRole accepts pg_cron's x-cron-secret", async function (): Promise<void> {
  assertEquals(CRON_SECRET_HEADER, "x-cron-secret");
  assertEquals(await isServiceRole(fromCron("cron-abc"), "sb_secret_abc", "cron-abc"), true);
  assertEquals(await isServiceRole(fromCron("cron-abc"), undefined, "cron-abc"), true);
});

Deno.test("isServiceRole accepts the cron secret and only the right one", async function () {
  assertEquals(await isServiceRole(fromCron("cron-abc"), "sb_secret_abc", "cron-abc"), true);
  assertEquals(await isServiceRole(fromCron("cron-other"), "sb_secret_abc", "cron-abc"), false);
  assertEquals(await isServiceRole(fromCron(""), "sb_secret_abc", "cron-abc"), false);
  assertEquals(await isServiceRole(fromCron(undefined), "sb_secret_abc", "cron-abc"), false);
  assertEquals(await isServiceRole(fromCron("cron-abc"), "sb_secret_abc", undefined), false);
  assertEquals(await isServiceRole(fromCron(""), "sb_secret_abc", ""), false);
});
