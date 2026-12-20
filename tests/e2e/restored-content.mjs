import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { expect } from "@playwright/test";
import { launchBrowser } from "./browser.mjs";

const base = process.env.TEST_URL || "http://localhost:3001";
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname))
  throw Error("Use a local test site");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const tag = "restored-" + randomUUID();
const ids = [tag + "-tour", tag + "-combo", tag + "-draft", tag + "-hidden"];
const content = {
  "tour-summary": { kind: "text", label: "Overview", value: "QA overview" },
};
let browser;
await db.connect();
try {
  for (const [index, id] of ids.entries()) {
    await db.query(
      `INSERT INTO products(id,type,title,price,original_price,rating,description,location,content,active,supply_verified,price_verified)
       VALUES($1,$2,$1,500000,700000,4.8,'QA description','Nha Trang',$3,$4,$5,true)`,
      [id, index === 1 ? "combo" : "tour", content, index !== 2, index !== 3],
    );
    if (index < 2)
      await db.query(
        `INSERT INTO translations(id,entity,entity_key,locale,value) VALUES($3,'product',$1,'en',$2)`,
        [
          id,
          {
            title: "Translated " + id,
            location: "Translated location",
            description: "Translated description",
            content: {
              "tour-summary": {
                kind: "text",
                label: "Overview",
                value: "Translated overview",
              },
            },
          },
          randomUUID(),
        ],
      );
  }
  browser = await launchBrowser();
  const page = await browser.newPage();
  const getRows = async (type) => {
    const response = await page.request.get(
      `${base}/api/products?type=${type}&q=${tag}`,
    );
    assert.equal(response.status(), 200);
    return (await response.json()).data;
  };
  for (const type of ["tour", "combo"]) {
    const rows = await getRows(type);
    assert.equal(rows.length, 1);
    const product = rows[0];
    assert.equal(Number(product.rating), 4.8);
    assert.equal(product.original_price, 700000);
    assert.equal(product.description, "QA description");
    assert.deepEqual(product.content, content);
    for (const key of [
      "partner_id",
      "created_at",
      "updated_at",
      "verified_details",
      "price_verified",
      "supply_verified",
    ])
      assert.equal(product[key], undefined, `Internal field exposed: ${key}`);
  }
  await page.request.post(base + "/api/locale", {
    headers: { origin: base },
    data: { locale: "en" },
  });
  for (const type of ["tour", "combo"]) {
    const [product] = await getRows(type);
    assert.equal(product.title, "Translated " + product.id);
    assert.equal(product.location, "Translated location");
    assert.equal(product.description, "Translated description");
    assert.equal(product.content["tour-summary"].value, "Translated overview");
  }
  await page.request.post(base + "/api/locale", {
    headers: { origin: base },
    data: { locale: "vi" },
  });
  await db.query("UPDATE products SET price_verified=false WHERE id=$1", [
    ids[0],
  ]);
  assert.equal((await getRows("tour"))[0].price, null);
  await db.query("UPDATE products SET price_verified=true WHERE id=$1", [
    ids[0],
  ]);

  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(base + "/tour-hang-ngay");
    await page.locator("body[data-hydrated=true]").waitFor();
    await expect(
      page.locator("section[aria-labelledby=tour-steps-title] ol > li"),
    ).toHaveCount(4);
    await expect(
      page.locator("section[aria-labelledby=tour-faq-title] details"),
    ).toHaveCount(3);
    await page
      .locator("section[aria-labelledby=tour-faq-title] summary")
      .first()
      .click();
    await expect(
      page.locator("section[aria-labelledby=tour-faq-title] details").first(),
    ).toHaveAttribute("open", "");
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Tour overflow at ${width}`,
    );
    await page.goto(base + "/xe-dua-don");
    await page.locator("body[data-hydrated=true]").waitFor();
    await expect(page.locator(".transfer-fleet article")).toHaveCount(4);
    for (const card of await page.locator(".transfer-fleet article").all()) {
      await expect(card.locator("h3")).not.toBeEmpty();
      await expect(card.locator("p")).not.toBeEmpty();
      if (
        await card.evaluate((node) =>
          node.classList.contains("transfer-vehicle-vip"),
        )
      ) {
        await expect(card.locator('a[href^="https://zalo.me/"]')).toBeVisible();
      } else assert.ok((await card.locator("li").count()) >= 3);
    }
    await expect(
      page
        .locator("section")
        .filter({ has: page.locator(".transfer-benefits-heading") })
        .locator("li"),
    ).toHaveCount(4);
    const footer = page.locator("footer");
    await expect(footer.locator('a[href="/#combo"]')).toHaveCount(1);
    await expect(
      footer.locator('a[href="/tour-hang-ngay?type=combo"]'),
    ).toHaveCount(1);
    for (const name of ["Instagram", "YouTube", "TikTok"])
      await expect(footer.getByRole("link", { name, exact: true })).toHaveCount(
        1,
      );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `Transfer overflow at ${width}`,
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS restored content: tour/transfer sections, footer, public metadata and translations, hidden products, unverified prices, responsive layouts",
  );
} finally {
  await browser?.close();
  await db.query(
    "DELETE FROM translations WHERE entity='product' AND entity_key=ANY($1::text[])",
    [ids],
  );
  await db.query("DELETE FROM products WHERE id=ANY($1::text[])", [ids]);
  await db.end();
}
