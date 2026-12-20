import assert from "node:assert/strict";

const origin = new URL(process.argv[2] || process.env.APP_URL).origin;
const expected = process.argv[3] || process.env.GITHUB_SHA;
assert(
  expected && /^[0-9a-f]{7,64}$/i.test(expected),
  "Supply the expected Git SHA",
);

async function read(path) {
  const response = await fetch(origin + path, {
    signal: AbortSignal.timeout(20000),
    redirect: "error",
    cache: "no-store",
  });
  assert.equal(response.status, 200, path + " returned " + response.status);
  return response;
}

const version = await (await read("/api/version")).json();
assert(
  version.commit.startsWith(expected.toLowerCase()),
  "Unexpected deployment " + version.commit,
);
assert.equal((await (await read("/api/health")).json()).status, "ok");
const xml = await (await read("/sitemap.xml")).text();
const urls = Array.from(
  xml.matchAll(/<loc>([^<]+)<\/loc>/g),
  (match) => new URL(match[1]),
);
assert(
  urls.length && urls.every((url) => url.origin === origin),
  "Check APP_URL and sitemap origins",
);
const paths = ["/", "/khach-san", "/tour-hang-ngay", "/xe-dua-don"];
for (const prefix of ["/khach-san/", "/tour-hang-ngay/", "/combo/"]) {
  const detail = urls.find((url) => url.pathname.startsWith(prefix));
  assert(detail, "No published page in sitemap for " + prefix);
  paths.push(detail.pathname);
}
for (const path of paths) {
  const html = await (await read(path)).text();
  assert(
    /<main\b/.test(html) && !html.includes("NEXT_HTTP_ERROR_FALLBACK;404"),
    path,
  );
}
console.log(
  "PASS",
  origin,
  version.commit,
  paths.length,
  "public pages and database readiness",
);
