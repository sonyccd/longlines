import { assertEquals } from "@std/assert";

// `supabase functions deploy` bundles each function with its own deno.json as
// the import map; the root deno.json that tests and `deno task check` use is
// not consulted. A function without one passes CI and fails to deploy
// ("Relative import path ... not prefixed"), as import-cty first did.

const functionsDir = new URL("../../", import.meta.url);
const root = JSON.parse(Deno.readTextFileSync(new URL("../../../../deno.json", import.meta.url)));

// A deploy reads only the function's deno.json, never deno.lock, so a range
// such as `@2` ships whatever release npm has that day.
Deno.test("the root deno.json pins every npm package to an exact version", function (): void {
  const ranged: string[] = [];
  for (const specifier of Object.values(root.imports)) {
    if (typeof specifier !== "string" || !specifier.startsWith("npm:")) {
      continue;
    }
    if (!/@\d+\.\d+\.\d+$/.test(specifier)) {
      ranged.push(specifier);
    }
  }
  assertEquals(ranged, [], "npm imports without an exact version");
});

Deno.test(
  "every function has a deno.json mapping supabase-js like the root one",
  function (): void {
    const missing: string[] = [];
    for (const entry of Deno.readDirSync(functionsDir)) {
      if (!entry.isDirectory || entry.name.startsWith("_")) {
        continue;
      }
      const path = new URL(`${entry.name}/deno.json`, functionsDir);
      let config;
      try {
        config = JSON.parse(Deno.readTextFileSync(path));
      } catch {
        missing.push(entry.name);
        continue;
      }
      let mapped: unknown = undefined;
      if (config.imports !== null && config.imports !== undefined) {
        mapped = config.imports["@supabase/supabase-js"];
      }
      assertEquals(
        mapped,
        root.imports["@supabase/supabase-js"],
        `${entry.name}/deno.json maps @supabase/supabase-js differently`,
      );
    }
    assertEquals(missing, [], "functions without a deno.json");
  },
);

Deno.test(
  "archive's and convert-archive's deno.json map hyparquet-writer like the root one",
  function (): void {
    for (const name of ["archive", "convert-archive"]) {
      const config = JSON.parse(Deno.readTextFileSync(new URL(`${name}/deno.json`, functionsDir)));
      let mapped: unknown = undefined;
      if (config.imports !== null && config.imports !== undefined) {
        mapped = config.imports["hyparquet-writer"];
      }
      assertEquals(mapped, root.imports["hyparquet-writer"], name);
    }
  },
);

// The root deno.lock is the only lock. A function's own would pin the versions it was made
// with, and nothing keeps it in step when the root and the function's deno.json move on.
Deno.test("no function has a deno.lock of its own", function (): void {
  const locked: string[] = [];
  for (const entry of Deno.readDirSync(functionsDir)) {
    if (!entry.isDirectory) {
      continue;
    }
    try {
      Deno.statSync(new URL(`${entry.name}/deno.lock`, functionsDir));
      locked.push(entry.name);
    } catch (error) {
      if (!(error instanceof Deno.errors.NotFound)) {
        throw error;
      }
    }
  }
  assertEquals(locked, [], "function directories with a deno.lock");
});

// Zod validates external data (_shared/validate.ts), which every function will load.
Deno.test("every function's deno.json maps zod like the root one", function (): void {
  for (const entry of Deno.readDirSync(functionsDir)) {
    if (!entry.isDirectory || entry.name.startsWith("_")) {
      continue;
    }
    const path = new URL(`${entry.name}/deno.json`, functionsDir);
    const config = JSON.parse(Deno.readTextFileSync(path));
    let mapped: unknown = undefined;
    if (config.imports !== null && config.imports !== undefined) {
      mapped = config.imports["zod"];
    }
    assertEquals(mapped, root.imports["zod"], `${entry.name}/deno.json maps zod differently`);
  }
});

// The gateway's JWT check understands only the legacy keys (issue #300), so every function
// checks its own caller and config.toml turns the check off for each, a new one included.
Deno.test("every function is deployed with verify_jwt = false", function (): void {
  const config = Deno.readTextFileSync(new URL("../../../config.toml", import.meta.url));
  const checked: string[] = [];
  for (const entry of Deno.readDirSync(functionsDir)) {
    if (!entry.isDirectory || entry.name.startsWith("_")) {
      continue;
    }
    if (!config.includes(`[functions.${entry.name}]\nverify_jwt = false\n`)) {
      checked.push(entry.name);
    }
  }
  assertEquals(checked, [], "functions still relying on the gateway's JWT check");
});
