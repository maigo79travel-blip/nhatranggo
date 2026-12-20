import "server-only";
export function siteOrigin() {
  const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return new URL(
    process.env.APP_URL || (host ? "https://" + host : "http://localhost:3001"),
  ).origin;
}
