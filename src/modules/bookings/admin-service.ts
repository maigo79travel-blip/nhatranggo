import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { status, id, text } from "@/lib/validation";
import type { BookingFilters } from "./admin-filters";
import { reserveRoom } from "@/modules/travel/room-inventory";
import { reserveTourSeats } from "@/modules/travel/tour-availability";

function bookingSelection(filters: BookingFilters) {
  const params: string[] = [];
  const bind = (value: string) => {
    params.push(value);
    return `$${params.length}`;
  };
  const filtersSql = [];
  if (filters.status) filtersSql.push(`b.status=${bind(filters.status)}`);
  if (filters.type) filtersSql.push(`p.type=${bind(filters.type)}`);
  if (filters.from)
    filtersSql.push(`b.departure_date>=${bind(filters.from)}::date`);
  if (filters.to)
    filtersSql.push(`b.departure_date<=${bind(filters.to)}::date`);
  if (filters.q) {
    const pattern = bind("%" + filters.q.replace(/[\\%_]/g, "\\$&") + "%");
    filtersSql.push(
      `(b.id::text ILIKE ${pattern} OR b.phone ILIKE ${pattern} OR b.customer_name ILIKE ${pattern} OR p.title ILIKE ${pattern})`,
    );
  }
  const from = "FROM bookings b JOIN products p ON p.id=b.product_id";
  return {
    selection: filtersSql.length
      ? `${from} WHERE ${filtersSql.join(" AND ")}`
      : from,
    params,
  };
}

export async function listAdminBookings(
  filters: BookingFilters,
  requestedPage: number,
) {
  const { selection, params } = bookingSelection(filters);
  const pageSize = 10;
  const {
    rows: [count],
  } = await db.query<{ total: number }>(
    `SELECT count(*)::int AS total ${selection}`,
    params,
  );
  const pages = Math.max(1, Math.ceil(count.total / pageSize));
  const page = Math.min(requestedPage, pages);
  const { rows } = await db.query(
    `SELECT b.*,b.departure_date::text AS departure_date,b.return_date::text AS return_date,
       p.type AS product_type,p.title,(SELECT title FROM rooms WHERE id=b.room_id) AS room_title
       ${selection} ORDER BY b.created_at DESC,b.id DESC LIMIT ${pageSize} OFFSET $${params.length + 1}`,
    [...params, (page - 1) * pageSize],
  );
  return { data: rows, total: count.total, page, pages };
}
export const bookingUpdateSchema = z.object({
  id: z.uuid(),
  status,
  revision: z.number().int().nonnegative().optional(),
  paid_amount: z.coerce.number().int().min(0).max(1e12).optional(),
  partner_cost: z.coerce.number().int().min(0).max(1e12).optional(),
  assignee: z.string().trim().max(120).optional(),
  availability_checked: z.boolean().optional(),
  needs_followup: z.boolean().optional(),
  partner_id: id,
  internal_notes: text,
  confirmed_total: z.coerce
    .number()
    .int()
    .min(0)
    .max(1000000000000)
    .nullable()
    .default(null),
  name: z.string().trim().min(2).max(120).optional(),
  phone: z
    .string()
    .regex(/^(\+84|0)[0-9]{9,10}$/)
    .optional(),
});
export async function updateBooking(
  input: z.infer<typeof bookingUpdateSchema>,
  actorId: string,
) {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const {
      rows: [current],
    } = await client.query<{
      assignee: string | null;
      availability_checked: boolean;
      revision: number;
      room_id: string | null;
      room_count: number;
      checkout: string;
      paid_amount: string;
      product_id: string;
      date: string;
      guests: number;
      status: string;
      type: string;
    }>(
      `SELECT b.revision,b.paid_amount,b.room_count,b.room_id,b.return_date::text AS checkout,b.product_id,b.departure_date::text AS date,b.guests,b.status,b.assignee,b.availability_checked,p.type
       FROM bookings b JOIN products p ON p.id=b.product_id
       WHERE b.id=$1 FOR UPDATE OF b FOR SHARE OF p`,
      [input.id],
    );
    if (!current) throw new AppError("Không tìm thấy yêu cầu", 404);
    if (input.revision != null && current.revision !== input.revision)
      throw new AppError(
        "Đơn đã được cập nhật. Hãy tải lại trước khi lưu.",
        409,
      );
    if (
      input.confirmed_total != null &&
      (input.paid_amount ?? Number(current.paid_amount)) > input.confirmed_total
    )
      throw new AppError("Tiền đã thu vượt tổng giá xác nhận.");
    if (
      current.room_id &&
      current.status === "cancelled" &&
      input.status !== "cancelled"
    )
      await reserveRoom(
        client,
        current.room_id,
        current.product_id,
        current.date,
        current.checkout,
        current.guests,
        "Hạng phòng không còn phù hợp.",
        current.room_count,
      );
    if (
      ["confirmed", "completed"].includes(input.status) &&
      (!(input.assignee ?? current.assignee) ||
        !(input.availability_checked ?? current.availability_checked) ||
        input.confirmed_total == null)
    )
      throw new AppError(
        "Cần người phụ trách, xác minh khả năng cung cấp và tổng giá đã thỏa thuận.",
      );
    if (
      current.type === "tour" &&
      current.status === "cancelled" &&
      input.status !== "cancelled"
    )
      await reserveTourSeats(
        client,
        current.product_id,
        current.date,
        current.guests,
      );
    if (input.partner_id) {
      const partner = await client.query(
        `SELECT id FROM partners WHERE id=$1 AND
           (active OR id=(SELECT partner_id FROM bookings WHERE id=$2)) FOR SHARE`,
        [input.partner_id, input.id],
      );
      if (!partner.rowCount) throw new AppError("Đối tác không hoạt động");
    }
    const result = await client.query(
      "UPDATE bookings SET status=$2,partner_id=$3,internal_notes=$4,customer_name=COALESCE($5,customer_name),phone=COALESCE($6,phone),confirmed_total=$7,assignee=COALESCE($8,assignee),availability_checked=COALESCE($9,availability_checked),needs_followup=COALESCE($10,needs_followup),paid_amount=COALESCE($11,paid_amount),partner_cost=COALESCE($12,partner_cost),revision=revision+1,updated_at=now() WHERE id=$1 RETURNING *",
      [
        input.id,
        input.status,
        input.partner_id,
        input.internal_notes,
        input.name ?? null,
        input.phone ?? null,
        input.confirmed_total,
        input.assignee,
        input.availability_checked,
        input.needs_followup,
        input.paid_amount,
        input.partner_cost,
      ],
    );
    await client.query(
      "INSERT INTO booking_history(id,booking_id,actor_id,status,notes,confirmed_total) VALUES($1,$2,$3,$4,$5,$6)",
      [
        randomUUID(),
        input.id,
        actorId,
        input.status,
        input.internal_notes,
        input.confirmed_total,
      ],
    );
    const booking = result.rows[0];
    await client.query(
      "INSERT INTO customers(id,name,phone) VALUES($1,$2,$3) ON CONFLICT(phone) DO UPDATE SET name=EXCLUDED.name",
      [randomUUID(), booking.customer_name, booking.phone],
    );
    await client.query("COMMIT");
    return result.rows[0];
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
const exportColumns = [
  { key: "id", header: "Mã yêu cầu", width: 38 },
  { key: "customer_name", header: "Khách hàng", width: 25 },
  { key: "phone", header: "Điện thoại", width: 18 },
  { key: "title", header: "Dịch vụ", width: 48 },
  { key: "departure_date", header: "Ngày sử dụng", width: 16 },
  { key: "return_date", header: "Ngày trả phòng / lượt về", width: 23 },
  { key: "room_count", header: "Số phòng", width: 12 },
  { key: "guests", header: "Số khách", width: 12 },
  { key: "unit_price", header: "Giá tham khảo (VNĐ)", width: 23 },
  { key: "confirmed_total", header: "Tổng xác nhận (VNĐ)", width: 24 },
  { key: "paid_amount", header: "Đã thu (VNĐ)", width: 22 },
  { key: "partner_cost", header: "Chi phí đối tác (VNĐ)", width: 22 },
  { key: "status", header: "Trạng thái", width: 19 },
  { key: "internal_notes", header: "Ghi chú nội bộ", width: 48 },
  { key: "departure_time", header: "Giờ đón", width: 12 },
  { key: "return_time", header: "Giờ đón lượt về", width: 17 },
  { key: "return_unit_price", header: "Giá lượt về (VNĐ)", width: 21 },
  { key: "flight_number", header: "Chuyến bay", width: 17 },
] as const;

export async function exportBookings(
  filters: BookingFilters,
  format: "xlsx" | "csv",
) {
  const { selection, params } = bookingSelection(filters);
  const { rows } = await db.query(
    `SELECT b.id,b.customer_name,b.phone,p.title,b.departure_date::text,b.return_date::text,b.departure_time::text,b.return_time::text,b.return_unit_price,b.flight_number,CASE WHEN b.room_id IS NOT NULL THEN b.room_count END AS room_count,b.guests,b.unit_price,b.confirmed_total,b.paid_amount::float,b.partner_cost::float,b.status,b.internal_notes
       ${selection} ORDER BY b.created_at DESC,b.id DESC LIMIT 10001`,
    params,
  );
  if (rows.length > 10000)
    throw new AppError(
      "Mỗi lần xuất tối đa 10.000 đơn. Hãy thu hẹp khoảng ngày.",
      422,
    );

  if (format === "xlsx") {
    const { default: writeExcel } = await import("write-excel-file/node");
    const body = await writeExcel(
      [
        exportColumns.map(({ header }) => ({
          value: header,
          fontWeight: "bold" as const,
        })),
        ...rows.map((row) =>
          exportColumns.map(({ key }) => {
            const value = row[key];
            if (value == null) return null;
            return key === "confirmed_total" || typeof value === "number"
              ? { value: Number(value) }
              : { value: String(value) };
          }),
        ),
      ],
      {
        sheet: "Đặt chỗ",
        stickyRowsCount: 1,
        columns: exportColumns.map(({ width }) => ({ width })),
      },
    ).toBuffer();
    return {
      body: new Uint8Array(body),
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    };
  }

  const cell = (v: unknown) => {
    let value = String(v ?? "");
    if (/^[\s]*[=+@-]|^[\t\r\n]/.test(value)) value = "'" + value;
    return '"' + value.replaceAll('"', '""') + '"';
  };
  const keys = exportColumns.map(({ key }) => key);
  return {
    body:
      "\uFEFF" +
      [keys, ...rows.map((row) => keys.map((key) => row[key]))]
        .map((row) => row.map(cell).join(","))
        .join("\r\n"),
    type: "text/csv; charset=utf-8",
  };
}
