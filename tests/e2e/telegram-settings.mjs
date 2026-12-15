import assert from "node:assert/strict";
import fs from "node:fs/promises";
import pg from "pg";
import { createHash } from "node:crypto";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";

if (process.env.TEST_DISPOSABLE_DB !== "1")
  throw Error("Telegram settings tests require a disposable database.");
const base = process.env.TEST_URL || "http://localhost:3001";
assert.ok(["localhost", "127.0.0.1"].includes(new URL(base).hostname));
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const token = "123456789:QA_NOT_A_REAL_TOKEN";
await db.connect();
const browser = await launchBrowser();
try {
  const context = await browser.newContext();
  const page = await context.newPage();
  const credentials = process.env.TEST_ADMIN_USER
    ? ""
    : await fs.readFile(".local/admin-access.txt", "utf8");
  const adminUsername =
    process.env.TEST_ADMIN_USER || credentials.match(/^Username: (.+)$/m)[1];
  const login = await page.request.post(base + "/api/admin/session", {
    data: {
      username: adminUsername,
      password:
        process.env.TEST_ADMIN_PASSWORD ||
        credentials.match(/^Password: (.+)$/m)[1],
    },
  });
  assert.equal(login.status(), 200);
  const anonymous = await browser.newContext();
  for (const method of ["get", "put", "post"])
    assert.equal(
      (
        await anonymous.request[method](base + "/api/admin/telegram", {
          data: {},
        })
      ).status(),
      401,
    );
  await anonymous.close();

  for (const role of ["editor", "booking"]) {
    const username = `telegram-qa-${role}-${Date.now()}`;
    const password = "TelegramQA!local_only_123";
    const created = await page.request.post(base + "/api/admin/users", {
      headers: { origin: base },
      data: { username, password, role, active: true },
    });
    assert.equal(created.status(), 201);
    const staff = await browser.newContext();
    assert.equal(
      (
        await staff.request.post(base + "/api/admin/session", {
          data: { username, password },
        })
      ).status(),
      200,
    );
    for (const method of ["get", "put", "post"])
      assert.equal(
        (
          await staff.request[method](base + "/api/admin/telegram", {
            data: {},
          })
        ).status(),
        403,
      );
    await staff.close();
  }
  const values = {
    enabled: true,
    botToken: token,
    chatId: "-1001234567890",
    threadId: "42",
    notifyTransfers: true,
    notifyTours: true,
    notifyOther: true,
  };
  const save = async (data) => {
    const response = await page.request.put(base + "/api/admin/telegram", {
      headers: { origin: base },
      data,
    });
    assert.equal(response.status(), 200, await response.text());
    const result = await response.json();
    assert.ok(
      !JSON.stringify(result).includes(token),
      "Token leaked in response",
    );
    return result.data;
  };
  if (process.env.TELEGRAM_BOT_TOKEN) {
    const legacy = (
      await (await page.request.get(base + "/api/admin/telegram")).json()
    ).data;
    assert.equal(legacy.envFallbackActive, true);
    await db.query(
      "UPDATE notification_settings SET enabled=true,updated_by='legacy-admin' WHERE id='telegram'",
    );
    assert.equal(
      (await (await page.request.get(base + "/api/admin/telegram")).json()).data
        .hasBotToken,
      true,
    );
    await save({ ...values, botToken: undefined, threadId: "" });
    assert.equal(
      (
        await db.query(
          "SELECT bot_token FROM notification_settings WHERE id='telegram'",
        )
      ).rows[0].bot_token,
      process.env.TELEGRAM_BOT_TOKEN,
    );
  }
  // Once an admin saves settings, empty Topic ID and deleted tokens must not
  // silently reactivate environment fallback values.
  await save(values);
  const kept = await save({ ...values, botToken: undefined, threadId: "" });
  assert.equal(kept.threadId, "");
  assert.equal(kept.hasBotToken, true);
  assert.equal(kept.envFallbackActive, false);
  assert.equal(
    (
      await db.query(
        "SELECT bot_token FROM notification_settings WHERE id='telegram'",
      )
    ).rows[0].bot_token,
    token,
  );
  const removed = await save({
    ...values,
    enabled: false,
    botToken: undefined,
    clearBotToken: true,
    chatId: "",
    threadId: "",
  });
  assert.equal(removed.enabled, false);
  assert.equal(removed.hasBotToken, false);
  assert.equal(removed.chatId, "");
  assert.equal(removed.threadId, "");
  assert.equal(removed.envFallbackActive, false);
  assert.equal(
    (
      await page.request.put(base + "/api/admin/telegram", {
        headers: { origin: base },
        data: { ...values, botToken: undefined },
      })
    ).status(),
    400,
  );
  for (const invalid of [
    { chatId: "bad chat" },
    { threadId: "0" },
    { threadId: "9007199254740992" },
    { botToken: "bad-token" },
  ])
    assert.equal(
      (
        await page.request.put(base + "/api/admin/telegram", {
          headers: { origin: base },
          data: { ...values, ...invalid },
        })
      ).status(),
      400,
    );
  assert.equal(
    (
      await page.request.put(base + "/api/admin/telegram", {
        headers: { origin: "https://untrusted.invalid" },
        data: values,
      })
    ).status(),
    403,
  );

  const actor = (
    await db.query("SELECT id FROM admin_users WHERE username=$1", [
      adminUsername,
    ])
  ).rows[0];
  const limitKey = createHash("sha256")
    .update(`admin-telegram-test:direct:${actor.id}`)
    .digest("hex");
  await db.query(
    "INSERT INTO request_limits(key,attempts,expires_at) VALUES($1,5,now()+interval '1 minute')",
    [limitKey],
  );
  const limited = await page.request.post(base + "/api/admin/telegram", {
    headers: { origin: base },
    data: { botToken: token, chatId: values.chatId, threadId: "" },
  });
  assert.equal(limited.status(), 429);
  assert.ok(Number(limited.headers()["retry-after"]) > 0);
  await db.query("DELETE FROM request_limits WHERE key=$1", [limitKey]);

  // A failed load must not show an editable form with defaults that could
  // overwrite the saved configuration. Retry uses the authenticated real API.
  await page.route(
    "**/api/admin/telegram",
    (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Không tải được cấu hình QA" }),
      }),
    { times: 1 },
  );
  await page.goto(base + "/admin/cai-dat/telegram");
  await expect(page.locator(".ad-panel").getByRole("alert")).toContainText(
    "Không tải được cấu hình QA",
  );
  await expect(
    page.getByRole("button", { name: "Lưu cấu hình", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Tải lại cấu hình" }).click();
  await expect(page.locator('input[name="botToken"]')).toBeVisible();
  await page.locator('input[name="botToken"]').fill(token);
  await page.locator('input[name="chatId"]').fill(values.chatId);
  await page.locator('input[name="threadId"]').fill("42");
  await page
    .getByLabel("Bật gửi thông báo Telegram tự động khi có yêu cầu mới")
    .check();
  await page.getByRole("button", { name: "Lưu cấu hình", exact: true }).click();
  await expect(page.locator(".ad-panel").getByRole("status")).toContainText(
    "Đã lưu cấu hình",
  );
  await expect(page.locator('input[name="botToken"]')).toHaveValue("");
  await page.reload();
  await expect(page.locator('input[name="chatId"]')).toHaveValue(values.chatId);
  await expect(page.locator('input[name="threadId"]')).toHaveValue("42");
  await page.locator('input[name="threadId"]').fill("");

  // Stub only the intentional send-test action: this suite never sends a
  // message to Telegram or uses any real bot credentials.
  let tests = 0;
  await page.route("**/api/admin/telegram", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    assert.equal(route.request().postDataJSON().threadId, "");
    tests++;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        message: "Đã gửi tin nhắn thử tới Telegram thành công.",
      }),
    });
  });
  await page
    .getByRole("button", { name: "Gửi tin nhắn thử", exact: true })
    .click();
  await expect(page.locator(".ad-panel").getByRole("status")).toContainText(
    "Đã gửi tin nhắn thử",
  );
  assert.equal(tests, 1);
  await page.getByLabel("Xóa Bot Token đã lưu trong cơ sở dữ liệu").check();
  await expect(
    page.getByRole("button", { name: "Gửi tin nhắn thử", exact: true }),
  ).toBeDisabled();
  await page.getByText("Hướng dẫn kết nối Telegram", { exact: true }).click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Overflow at ${width}`,
    );
  }
  console.log(
    "PASS Telegram admin: save/reload, token secrecy/rotation/removal, explicit empty topic, validation, access/origin, failed-load retry, send-test UI and responsive layout; no external messages sent",
  );
} finally {
  await browser.close();
  await db.end();
}
