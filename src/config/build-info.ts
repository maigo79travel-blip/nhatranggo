// These three public values are frozen by next.config.ts during compilation.
// Runtime secrets and the rest of process.env are never serialized.
export const buildInfo = {
  version: process.env.NEXT_PUBLIC_APP_VERSION || "development",
  commit: process.env.NEXT_PUBLIC_BUILD_COMMIT || "unknown",
  environment: process.env.NEXT_PUBLIC_BUILD_ENVIRONMENT || "unknown",
};
