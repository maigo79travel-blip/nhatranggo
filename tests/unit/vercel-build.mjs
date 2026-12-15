import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import { vercelBuild } from "../../scripts/vercel-build.mjs";

const production = {
  VERCEL: "1",
  VERCEL_ENV: "production",
  DIRECT_URL: "postgresql://test:example@session.invalid:5432/postgres",
};

test("production builds then migrates; never seeds or sets up accounts", () => {
  const calls = [];
  vercelBuild(production, (command, args) => {
    calls.push([command, args]);
    return { status: 0 };
  });
  assert.deepEqual(calls, [
    ["npm", ["run", "build"]],
    [process.execPath, ["scripts/database.mjs", "migrate"]],
  ]);
  assert.equal(
    JSON.parse(fs.readFileSync("vercel.json", "utf8")).buildCommand,
    "node scripts/vercel-build.mjs",
  );
});

test("preview and local builds cannot trigger production migrations", () => {
  for (const env of [
    {},
    { VERCEL: "1", VERCEL_ENV: "preview", DIRECT_URL: production.DIRECT_URL },
    { VERCEL: "1", VERCEL_ENV: "development" },
  ]) {
    const calls = [];
    vercelBuild(env, (command, args) => {
      calls.push([command, args]);
      return { status: 0 };
    });
    assert.deepEqual(calls, [["npm", ["run", "build"]]]);
  }
});

test("missing system variables or invalid/transaction-pooler configuration blocks deployment", () => {
  for (const env of [
    { VERCEL: "1" },
    { ...production, DIRECT_URL: undefined },
    { ...production, DIRECT_URL: "invalid" },
    { ...production, DIRECT_URL: "https://example.invalid" },
    {
      ...production,
      DIRECT_URL: "postgresql://test:example@transaction.invalid:6543/postgres",
    },
    { ...production, DIRECT_URL: production.DIRECT_URL + "?pgbouncer=true" },
  ]) {
    assert.throws(() =>
      vercelBuild(env, () =>
        assert.fail("Invalid configuration executed a command"),
      ),
    );
  }
});

test("build failure skips migrations and migration failure stops deployment", () => {
  for (const failingStep of [1, 2]) {
    let calls = 0;
    assert.throws(
      () =>
        vercelBuild(production, () => ({
          status: ++calls === failingStep ? 1 : 0,
        })),
      /Deployment stopped/,
    );
    assert.equal(calls, failingStep);
  }
  assert.throws(
    () =>
      vercelBuild(production, () => ({
        error: Error("spawn failed"),
        status: null,
      })),
    /Deployment stopped/,
  );
});
