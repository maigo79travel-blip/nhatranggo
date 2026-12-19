export function resolveBuildInfo(version, env, readGitCommit = () => "") {
  const validCommit = (value) =>
    typeof value === "string" && /^[a-f\d]{7,64}$/i.test(value.trim());
  let commit = [env.VERCEL_GIT_COMMIT_SHA, env.GITHUB_SHA].find(validCommit);
  if (!commit) {
    try {
      commit = readGitCommit();
    } catch {
      commit = "";
    }
  }
  const environment = ["production", "preview"].includes(env.VERCEL_ENV)
    ? env.VERCEL_ENV
    : env.VERCEL_ENV === "development" || env.NODE_ENV === "development"
      ? "local"
      : env.VERCEL === "1"
        ? "unknown"
        : "self-hosted";
  return {
    version,
    commit: validCommit(commit) ? commit.trim().toLowerCase() : "unknown",
    environment,
  };
}
