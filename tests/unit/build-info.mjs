import assert from "node:assert/strict";
import test from "node:test";
import { resolveBuildInfo } from "../../scripts/lib/build-info.mjs";

const a = "a".repeat(40),
  b = "b".repeat(40);
test("deployment SHA takes precedence over CI and a local checkout", () => {
  assert.deepEqual(
    resolveBuildInfo(
      "1.0.0",
      { VERCEL_ENV: "production", VERCEL_GIT_COMMIT_SHA: a, GITHUB_SHA: b },
      () => assert.fail("Should not read Git"),
    ),
    { version: "1.0.0", commit: a, environment: "production" },
  );
});
test("CI and local Git are fallbacks, with explicit environments", () => {
  assert.equal(
    resolveBuildInfo("1.0.0", { GITHUB_SHA: b, VERCEL_ENV: "preview" }).commit,
    b,
  );
  assert.deepEqual(
    resolveBuildInfo(
      "1.0.0",
      { NODE_ENV: "development", VERCEL_GIT_COMMIT_SHA: "invalid" },
      () => ` ${a.toUpperCase()}\n`,
    ),
    { version: "1.0.0", commit: a, environment: "local" },
  );
  assert.equal(
    resolveBuildInfo("1.0.0", { NODE_ENV: "production" }, () => a).environment,
    "self-hosted",
  );
});
test("missing metadata remains unknown and private environment values are excluded", () => {
  const value = resolveBuildInfo(
    "1.0.0",
    {
      VERCEL: "1",
      DATABASE_URL: "private-database",
      TELEGRAM_BOT_TOKEN: "private-token",
    },
    () => {
      throw Error("Git unavailable");
    },
  );
  assert.deepEqual(value, {
    version: "1.0.0",
    commit: "unknown",
    environment: "unknown",
  });
  assert.ok(!JSON.stringify(value).includes("private"));
});
