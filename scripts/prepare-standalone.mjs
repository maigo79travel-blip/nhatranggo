import { cpSync, existsSync } from "node:fs";
if (!process.env.VERCEL) {
  cpSync("public", ".next/standalone/public", { recursive: true });
  cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
  const sharpWinLib = "node_modules/@img/sharp-win32-x64/lib";
  if (existsSync(sharpWinLib)) {
    cpSync(
      sharpWinLib,
      ".next/standalone/node_modules/@img/sharp-win32-x64/lib",
      { recursive: true },
    );
  }
}
