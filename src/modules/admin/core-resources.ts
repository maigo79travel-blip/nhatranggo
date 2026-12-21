import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import {
  fastTrackRatesKey,
  fastTrackRatesSchema,
} from "@/modules/support/fast-track-rates";
import { isNavigationHref } from "@/lib/navigation";
import { passwordHash, verifyPassword } from "./auth";
import type { AdminOverviewData, AdminUser, Product } from "@/lib/types";
import { productSchema, type contentSchema } from "./content-validation";
import type { ContentScope, ProductSection } from "./routes";
import { transferAnswers } from "@/modules/travel/transfer-faq";
import { homeContentFields } from "./home-content-fields";
import { vietnamToday } from "@/modules/travel/search";
import { tourBookedGuests } from "@/modules/travel/tour-availability";

export async function getAdminOverview(
  includeBookings: boolean,
): Promise<AdminOverviewData> {
  const [catalog, categories, updates, bookingStats, bookings] =
    await Promise.all([
      db.query(
        `SELECT count(*)::int AS services, count(*) FILTER (WHERE active AND (type='hotel' OR supply_verified))::int AS active_services,
        (SELECT count(*)::int FROM site_content) AS content,
        (SELECT count(*)::int FROM transfer_fares WHERE active) AS fares
       FROM products WHERE type<>'transfer'`,
      ),
      db.query(
        "SELECT type,count(*)::int AS count FROM products WHERE type<>'transfer' AND active AND (type='hotel' OR supply_verified) GROUP BY type ORDER BY count(*) DESC,type",
      ),
      db.query(
        "SELECT id,title,type,image,updated_at FROM products WHERE type<>'transfer' ORDER BY updated_at DESC,id LIMIT 4",
      ),
      includeBookings
        ? db.query(
            `WITH local AS (SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS today)
             SELECT count(*)::int AS bookings,
             count(*) FILTER (WHERE created_at >= now()-interval '30 days')::int AS received_30d,
             count(*) FILTER (WHERE created_at >= now()-interval '30 days' AND status IN ('confirmed','completed'))::int AS converted_30d,
             count(*) FILTER (WHERE status='cancelled')::int AS cancelled,
             count(*) FILTER (WHERE status <> 'cancelled' AND departure_date=today AND kind='hotel')::int AS checkins,
             count(*) FILTER (WHERE status <> 'cancelled' AND return_date=today AND kind='hotel')::int AS checkouts,
             count(*) FILTER (WHERE status <> 'cancelled' AND departure_date=today AND kind='tour')::int AS tours_today,
             count(*) FILTER (WHERE status IN ('pending','contacted','confirmed') AND departure_date>=today AND kind='transfer' AND partner_id IS NULL)::int AS unassigned,
             (SELECT count(*)::int FROM notification_jobs WHERE attempts>=6) AS failed_notifications,
             COALESCE(sum(confirmed_total) FILTER (WHERE status IN ('confirmed','completed') AND departure_date=today),0)::float AS today_value,
             COALESCE(sum(confirmed_total) FILTER (WHERE status IN ('confirmed','completed') AND date_trunc('week',departure_date::timestamp)=date_trunc('week',today::timestamp)),0)::float AS week_value,
             COALESCE(sum(confirmed_total) FILTER (WHERE status IN ('confirmed','completed') AND date_trunc('month',departure_date::timestamp)=date_trunc('month',today::timestamp)),0)::float AS month_value,
             COALESCE(sum(confirmed_total) FILTER (WHERE status IN ('confirmed','completed') AND date_trunc('month',departure_date::timestamp)=date_trunc('month',today::timestamp)-interval '1 month'),0)::float AS previous_month,
             COALESCE(sum(confirmed_total-paid_amount) FILTER (WHERE status IN ('confirmed','completed')),0)::float AS outstanding,
             COALESCE(sum(confirmed_total-partner_cost) FILTER (WHERE status='completed'),0)::float AS gross_profit,
             (SELECT coalesce(sum(searches),0)::int FROM empty_search_counts) AS empty_searches,
             (SELECT count(*)::int FROM travel_inquiries) AS inquiries,
             (SELECT count(*)::int FROM travel_inquiries WHERE needs_followup) AS followups,
             count(*) FILTER (WHERE created_at >= (date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh'))::int AS new_today,
             count(*) FILTER (WHERE status='pending')::int AS pending,
             count(*) FILTER (WHERE status='completed')::int AS completed,
             COALESCE(sum(confirmed_total) FILTER (WHERE status='completed'),0)::float AS revenue
           FROM bookings b JOIN (SELECT id AS pid,type AS kind FROM products) p ON p.pid=b.product_id CROSS JOIN local`,
          )
        : null,
      includeBookings
        ? db.query(
            "SELECT b.id,b.customer_name,b.status,b.created_at,b.departure_date::text AS departure_date,p.title FROM bookings b JOIN products p ON p.id=b.product_id ORDER BY b.created_at DESC,b.id DESC LIMIT 5",
          )
        : null,
    ]);

  return {
    stats: {
      ...catalog.rows[0],
      ...(bookingStats?.rows[0] ?? {
        bookings: 0,
        new_today: 0,
        pending: 0,
        completed: 0,
        revenue: 0,
      }),
    },
    categories: categories.rows,
    bookings: bookings?.rows ?? [],
    updates: updates.rows,
  };
}

const RESOURCE_QUERIES: Record<string, string> = {
  products:
    "SELECT *,hotel_content(content,amenity_ids) AS content FROM products ORDER BY position,id",
  content: "SELECT * FROM site_content WHERE scope<>'evisa' ORDER BY scope,key",
  fares:
    "SELECT f.route,f.vehicle,f.price,e.captured_price,e.captured_on::text,e.partner_cost,e.suggested_min,e.suggested_max,e.source_page,e.conditions,r.title AS route_title FROM transfer_fares f LEFT JOIN transfer_fare_evidence e USING(route,vehicle) LEFT JOIN transfer_routes r ON r.code=f.route WHERE f.active ORDER BY r.title,f.route,f.vehicle",
  bookings:
    "SELECT b.*,b.departure_date::text AS departure_date,p.title FROM bookings b JOIN products p ON p.id=b.product_id ORDER BY b.created_at DESC LIMIT 500",
};

const faqDefaults = new Map(
  Object.entries(transferAnswers).map(([id, value]) => [
    "transfers.answer-" + id,
    {
      key: "transfers.answer-" + id,
      scope: "transfers",
      kind: "text",
      label: "Câu trả lời thường gặp số " + id,
      value,
    },
  ]),
);
const transferLabels: Record<string, string> = {
  "transfers.text-027": "Tiêu đề form đặt xe · Phần đầu",
  "transfers.text-028": "Tiêu đề form đặt xe · Phần giữa",
  "transfers.text-029": "Tiêu đề form đặt xe · Phần cuối",
  "transfers.attributes-015": "Ảnh xe 4 chỗ · Form đặt xe và đội xe",
  "transfers.attributes-017": "Ảnh xe 7 chỗ · Form đặt xe và đội xe",
  "transfers.attributes-021": "Ảnh xe 16 chỗ · Form đặt xe và đội xe",
};
// Keep the obsolete search form and old fare snapshots out of the editor.
const transferContentKeys = [
  ...Object.keys(transferLabels),
  "metadata.transfers",
  ...[
    "071",
    "072",
    "103",
    "104",
    "105",
    "106",
    "107",
    "108",
    "111",
    "112",
    "116",
    "117",
    "118",
    "121",
    "122",
    "136",
    "137",
    "138",
    "140",
    "141",
    "142",
    "146",
    "147",
    "148",
    "149",
    "150",
    "151",
    "152",
    "153",
    "154",
    "155",
    "156",
    "157",
    "159",
    "160",
    "161",
    "162",
    "163",
    "164",
    "165",
    "169",
    "172",
    "176",
    "178",
  ].map((id) => "transfers.text-" + id),
  ...["009", "023", "024"].map((id) => "transfers.attributes-" + id),
  ...faqDefaults.keys(),
];
export async function getAdminResourceList(
  resource: string,
  filters: { scope?: ContentScope; type?: ProductSection } = {},
): Promise<Record<string, unknown>[] | null> {
  if (resource === "products" && filters.type === "tour")
    return (
      await db.query(
        `SELECT p.*,
            EXISTS(SELECT 1 FROM departures d WHERE d.product_id=p.id AND d.supply_verified) AS has_departures,
            (SELECT min(d.date)::text FROM departures d
             WHERE d.product_id=p.id AND d.active AND d.supply_verified AND d.date >= $1::date
               AND (d.capacity IS NULL OR d.capacity > ${tourBookedGuests})) AS next_departure
         FROM products p WHERE p.type='tour' ORDER BY p.position,p.id`,
        [vietnamToday()],
      )
    ).rows;
  if (resource === "products" && filters.type)
    return (
      await db.query(
        "SELECT *,hotel_content(content,amenity_ids) AS content FROM products WHERE type=$1 ORDER BY position,id",
        [filters.type],
      )
    ).rows;
  if (resource === "content" && filters.scope) {
    const scope = filters.scope;
    const result = await db.query(
      `SELECT * FROM site_content
       WHERE ((scope=ANY($1::text[]) AND key<>'site.contact')
          OR ($2='contact' AND key='site.contact'))
          AND ($3::text[] IS NULL OR key=ANY($3::text[]))
       ORDER BY CASE WHEN key LIKE '%.text-%' OR key LIKE '%.attributes-%' THEN 1 ELSE 0 END,scope,key`,
      [
        scope === "shared" ? ["site", "header", "footer"] : [scope],
        scope,
        scope === "home" ? Object.keys(homeContentFields) : null,
      ],
    );
    if (scope === "transfers") {
      const entries = new Map<string, Record<string, unknown>>(
        result.rows.map((row) => [row.key, row]),
      );
      for (const [key, entry] of faqDefaults)
        if (!entries.has(key)) entries.set(key, entry);
      return transferContentKeys.flatMap((key) => {
        const row = entries.get(key);
        return row
          ? [{ ...row, display_label: transferLabels[key] ?? row.label }]
          : [];
      });
    }
    return scope === "home"
      ? result.rows.map((row) => ({
          ...row,
          display_label: homeContentFields[row.key],
        }))
      : result.rows;
  }
  if (!Object.hasOwn(RESOURCE_QUERIES, resource)) return null;
  const query = RESOURCE_QUERIES[resource];
  const result = await db.query(query);
  return result.rows;
}

export async function cloneAdminProduct(
  cloneId: string,
  title: string,
  type?: ProductSection,
) {
  const id = "product-" + randomUUID();
  const { rows } = await db.query(
    `INSERT INTO products(id,type,title,price,image,location,rating,description,position,original_price,collection_id,template_id,active,content,destination_id,partner_id,amenity_ids)
     SELECT $1,type,$2,price,image,location,rating,description,position,original_price,collection_id,template_id,false,content,destination_id,partner_id,amenity_ids
     FROM products WHERE id=$3 AND type<>'transfer' AND ($4::text IS NULL OR type=$4)
       AND (type='tour' OR template_id IS NOT NULL) RETURNING *`,
    [id, title, cloneId, type ?? null],
  );
  return rows[0] || null;
}

export async function listAdminProductOptions(type: ProductSection) {
  const { rows } = await db.query<Pick<Product, "id" | "title" | "active">>(
    "SELECT id,title,active FROM products WHERE type=$1 ORDER BY active DESC,title,id",
    [type],
  );
  return rows;
}

export async function getAdminProductTemplate(
  type: ProductSection,
  id: string,
) {
  const {
    rows: [product],
  } = await db.query(
    "SELECT *,hotel_content(content,amenity_ids) AS content FROM products WHERE id=$1 AND type=$2",
    [id, type],
  );
  if (!product) throw new AppError("Không tìm thấy dịch vụ mẫu", 404);
  return product;
}

function productValues(p: z.infer<typeof productSchema>) {
  return [
    p.id,
    p.title,
    p.type,
    p.price,
    p.original_price,
    p.image,
    p.location,
    p.rating,
    p.description,
    p.position,
    p.active,
    JSON.stringify(p.content),
    p.destination_id,
    p.partner_id,
    p.featured ?? null,
    p.supply_verified,
    p.price_verified,
    p.verified_details,
    p.type === "hotel" ? (p.amenity_ids ?? null) : [],
  ];
}

export async function createAdminProduct(
  body: Record<string, unknown>,
  type: ProductSection,
) {
  const product = productSchema.parse({ ...body, id: randomUUID(), type });
  const template = z.string().min(1).max(100).optional().parse(body.cloneId);
  const {
    rows: [saved],
  } = await db.query(
    `INSERT INTO products(
       id,title,type,price,original_price,image,location,rating,description,position,
       active,content,destination_id,partner_id,featured,supply_verified,price_verified,verified_details,amenity_ids,collection_id,template_id
     )
     SELECT $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,
            COALESCE($15::boolean,false),$16,$17,$18,COALESCE($19::uuid[],source.amenity_ids,ARRAY[]::uuid[]),source.collection_id,source.template_id
     FROM (SELECT $20::text AS id) selected
     LEFT JOIN products source ON source.id=selected.id AND source.type=$3
     WHERE selected.id IS NULL OR source.id IS NOT NULL
     RETURNING *`,
    [...productValues(product), template ?? null],
  );
  if (!saved) throw new AppError("Không tìm thấy dịch vụ mẫu", 404);
  return saved;
}

export async function updateAdminProduct(
  p: z.infer<typeof productSchema>,
  allowedTypes: ProductSection[],
) {
  if (p.type === "transfer") {
    throw new AppError("Sửa giá xe tại mục Bảng giá xe");
  }
  if (!allowedTypes.includes(p.type))
    throw new AppError("Bạn không có quyền chỉnh sửa loại dịch vụ này", 403);
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const {
      rows: [existing],
    } = await client.query<{ type: string }>(
      "SELECT type FROM products WHERE id=$1 AND type=ANY($2::text[]) FOR NO KEY UPDATE",
      [p.id, allowedTypes],
    );
    if (!existing)
      throw new AppError("Không tìm thấy dịch vụ có thể chỉnh sửa", 404);
    if (
      existing.type !== p.type &&
      (existing.type === "tour" || p.type === "tour")
    ) {
      const {
        rows: [inUse],
      } = await client.query<{ linked: boolean }>(
        `SELECT EXISTS(SELECT 1 FROM departures WHERE product_id=$1)
           OR EXISTS(SELECT 1 FROM bookings WHERE product_id=$1)
           OR EXISTS(SELECT 1 FROM rooms WHERE product_id=$1) AS linked`,
        [p.id],
      );
      if (inUse.linked)
        throw new AppError(
          "Dịch vụ đã có lịch, loại phòng hoặc đơn đặt nên không thể đổi loại.",
          409,
        );
    }
    const { rows } = await client.query(
      `UPDATE products SET title=$2,type=$3,price=$4,original_price=$5,image=$6,location=$7,rating=$8,description=$9,position=$10,active=$11,content=$12,destination_id=$13,partner_id=$14,featured=COALESCE($15,featured),supply_verified=$16,price_verified=$17,verified_details=$18,amenity_ids=COALESCE($19::uuid[],amenity_ids),updated_at=now()
       WHERE id=$1 RETURNING *`,
      productValues(p),
    );
    await client.query("COMMIT");
    return rows[0];
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function updateAdminContent(
  key: string,
  p: z.infer<typeof contentSchema>,
) {
  const faq = faqDefaults.get(key);
  if (faq) {
    if (p.kind !== "text") throw new AppError("Câu trả lời phải là văn bản");
    const value = z.string().trim().min(1).max(3000).parse(p.value);
    const saved = await db.query(
      `INSERT INTO site_content(key,scope,kind,label,value) VALUES($1,'transfers','text',$2,$3::jsonb)
       ON CONFLICT(key) DO UPDATE SET value=EXCLUDED.value,updated_at=now() RETURNING *`,
      [key, faq.label, JSON.stringify(value)],
    );
    return saved.rows[0];
  }
  const existing = await db.query(
    "SELECT kind FROM site_content WHERE key=$1 AND scope<>'evisa'",
    [key],
  );
  if (!existing.rows[0]) throw new AppError("Không tìm thấy nội dung", 404);
  if (existing.rows[0].kind !== p.kind) {
    throw new AppError("Không được đổi loại trường nội dung");
  }

  if (/^(fast-track|contact|lookup|blog)\.title$/.test(key)) {
    z.string()
      .trim()
      .min(1, "Tiêu đề không được bỏ trống")
      .max(200)
      .parse(p.value);
  }
  if (/^(fast-track|contact|lookup|blog)\.intro$/.test(key)) {
    z.string().max(2000).parse(p.value);
  }
  if (key === fastTrackRatesKey) fastTrackRatesSchema.parse(p.value);

  if (key === "site.contact") {
    const optionalChannel = z
      .union([
        z.url().refine((url) => url.startsWith("https://")),
        z.literal(""),
      ])
      .optional();
    z.object({
      phone: z.string().min(1).max(80),
      telephone: z.string().regex(/^[+0-9]+$/),
      email: z.union([z.email(), z.literal("")]).optional(),
      zalo: optionalChannel,
      whatsapp: optionalChannel,
      telegram: optionalChannel,
      facebook: optionalChannel,
      kakao: z.string().max(80).optional(),
      international: z.string().max(80).optional(),
      website: z.string().max(2000).refine(isNavigationHref).optional(),
    }).parse(p.value);
  }
  if (key === "site.mobile-navigation" || key === "site.navigation") {
    z.array(
      z.object({
        label: z.string().min(1).max(100),
        href: z
          .string()
          .trim()
          .max(2000)
          .refine(isNavigationHref, "Liên kết menu không hợp lệ"),
      }),
    )
      .max(30)
      .refine(
        (items) => new Set(items.map(({ href }) => href)).size === items.length,
        "Mỗi đường dẫn chỉ xuất hiện một lần trong menu",
      )
      .parse(p.value);
  }
  if (key === "site.metadata" || key.startsWith("metadata.")) {
    z.object({
      title: z.string().min(1).max(200),
      description: z.string().max(1000).optional(),
    }).parse(p.value);
  }

  const { rows } = await db.query(
    "UPDATE site_content SET label=$2,value=$3,updated_at=now() WHERE key=$1 RETURNING *",
    [key, p.label, JSON.stringify(p.value)],
  );
  return rows[0] || null;
}

export async function changeAdminPassword(
  user: AdminUser,
  currentPassword: string,
  newPassword: string,
) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const {
      rows: [account],
    } = await client.query<{ password_hash: string }>(
      "SELECT password_hash FROM admin_users WHERE id=$1 AND active FOR UPDATE",
      [user.id],
    );
    if (!account || !verifyPassword(currentPassword, account.password_hash))
      throw new AppError("Mật khẩu hiện tại không đúng");
    await client.query("UPDATE admin_users SET password_hash=$2 WHERE id=$1", [
      user.id,
      passwordHash(newPassword),
    ]);
    await client.query("DELETE FROM admin_sessions WHERE user_id=$1", [
      user.id,
    ]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
