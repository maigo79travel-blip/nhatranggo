import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export function vercelBuild(env = process.env, run = spawnSync) {
  const production = env.VERCEL_ENV === "production";
  if (env.VERCEL === "1" && !env.VERCEL_ENV)
    throw Error("Enable Vercel system environment variables before deploying.");
  if (production) {
    let direct;
    try {
      direct = new URL(env.DIRECT_URL);
    } catch {
      throw Error("Production requires DIRECT_URL for database migrations.");
    }
    if (
      !["postgres:", "postgresql:"].includes(direct.protocol) ||
      direct.port === "6543" ||
      direct.searchParams.get("pgbouncer") === "true"
    )
      throw Error(
        "DIRECT_URL must use a Postgres direct or session connection, not the transaction pooler.",
      );
  }
  const execute = (command, args) => {
    const result = run(command, args, { env, stdio: "inherit" });
    if (result.error || result.status !== 0)
      throw Error("Deployment stopped: " + command + " " + args.join(" "));
  };
  execute("npm", ["run", "build"]);
  if (production) {
    console.log(
      "Applying pending production database migrations before deployment.",
    );
    execute(process.execPath, ["scripts/database.mjs", "migrate"]);
  } else {
    console.log("Preview/local build: production database migrations skipped.");
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    vercelBuild();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
