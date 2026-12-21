import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { passwordHash } from "./auth";
import type { AdminUser } from "@/lib/types";
import { resources } from "./resources";
import { AppError } from "@/lib/errors";
export async function listRecords(resource: string) {
  const definition = resources[resource];
  if (!definition) throw new AppError("Không tìm thấy module", 404);
  if (resource === "customers")
    return (
      await db.query(`SELECT c.*,coalesce(s.orders,0) AS orders,coalesce(s.spent,0) AS spent,s.last_visit FROM customers c
  LEFT JOIN (SELECT phone,count(*)::int AS orders,sum(confirmed_total)::float AS spent,max(departure_date)::text AS last_visit
  FROM bookings WHERE status='completed' GROUP BY phone) s USING(phone) ORDER BY s.last_visit DESC NULLS LAST,c.id LIMIT 2000`)
    ).rows;
  const columns =
    resource === "amenities"
      ? "id,title,icon,position,active,en,zh,ko,ru,(SELECT count(*)::int FROM products WHERE amenities.id=ANY(amenity_ids)) AS hotel_count,(SELECT count(*)::int FROM rooms WHERE amenities.id=ANY(amenity_ids)) AS room_count"
      : resource === "rooms"
        ? "*,extra_amenities(amenities,amenity_ids) AS amenities"
        : resource === "users"
          ? "id,username,role,permissions,active,created_at"
          : resource === "inquiries"
            ? "id,kind,title,name,phone,departure_date::text,return_date::text,departure_time,return_time,guests,details,pickup_address,dropoff_address,distance_km,vehicle,flight_number,bags,assignee,status,confirmed_total,availability_checked,needs_followup,admin_notes,created_at"
            : "*";
  const requestScope =
    resource === "requests" ? " WHERE kind='fast-track'" : "";
  const order =
    resource === "amenities"
      ? "position,title,id"
      : resource === "articles"
        ? "updated_at DESC,id"
        : ["requests", "contacts", "inquiries"].includes(resource)
          ? "created_at DESC,id"
          : "id";
  return (
    await db.query(
      `SELECT ${columns} FROM ${definition.table}${requestScope} ORDER BY ${order} LIMIT 2000`,
    )
  ).rows;
}
export async function saveRecord(
  resource: string,
  body: unknown,
  actor: AdminUser,
  recordId?: string,
) {
  const definition = resources[resource];
  if (!definition) throw new AppError("Không tìm thấy module", 404);
  if (resource === "inquiries" && !recordId)
    throw new AppError("Yêu cầu được tạo từ biểu mẫu tư vấn.");
  const values = definition.schema.parse(body) as Record<string, unknown>;
  if (recordId) z.uuid().parse(recordId);
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    if (resource === "users") {
      await client.query("LOCK TABLE admin_users IN SHARE ROW EXCLUSIVE MODE");
      const owner = await client.query(
        "SELECT 1 FROM admin_users WHERE id=$1 AND active AND role='super_admin'",
        [actor.id],
      );
      if (!owner.rowCount)
        throw new AppError("Chỉ quản trị viên mới được phân quyền", 403);
      if (!recordId && !values.password)
        throw new AppError("Tài khoản mới cần mật khẩu từ 12 ký tự");
      if (
        recordId === actor.id &&
        (!values.active || values.role !== "super_admin")
      )
        throw new AppError(
          "Không được tự khóa hoặc hạ quyền tài khoản đang dùng",
        );
      if (recordId && (!values.active || values.role !== "super_admin")) {
        const count = await client.query(
          "SELECT count(*)::int AS n FROM admin_users WHERE role='super_admin' AND active=true AND id<>$1",
          [recordId],
        );
        if (count.rows[0].n < 1)
          throw new AppError("Phải giữ ít nhất một quản trị cao nhất");
      }
      if (values.role !== "staff") values.permissions = [];
      if (values.password)
        values.password_hash = passwordHash(String(values.password));
      delete values.password;
    }
    if (resource === "destinations" && recordId) {
      const old = (
        await client.query(
          "SELECT code FROM destinations WHERE id=$1 FOR UPDATE",
          [recordId],
        )
      ).rows[0];
      if (
        old &&
        old.code !== values.code &&
        (
          await client.query(
            "SELECT 1 FROM transfer_routes WHERE pickup_id=$1 OR dropoff_id=$1 LIMIT 1",
            [recordId],
          )
        ).rowCount
      )
        throw new AppError(
          "Điểm đến đã có tuyến xe; giữ mã hiện tại hoặc tạo điểm đến mới",
        );
    }
    if (resource === "routes") {
      const endpoints = await client.query(
        "SELECT id,code FROM destinations WHERE id=ANY($1::uuid[]) AND active=true FOR SHARE",
        [[values.pickup_id, values.dropoff_id]],
      );
      if (endpoints.rowCount !== 2)
        throw new AppError("Điểm đón / trả không hoạt động");
      const pickup = endpoints.rows.find((r) => r.id === values.pickup_id).code;
      const dropoff = endpoints.rows.find(
        (r) => r.id === values.dropoff_id,
      ).code;
      const code = pickup + "_" + dropoff;
      if (code.length > 85)
        throw new AppError("Mã tuyến không được dài hơn 85 ký tự");
      values.code = code;
      if (!recordId && !values.category) {
        const codes = [pickup, dropoff];
        values.category = codes.includes("CXR")
          ? "airport"
          : codes.some((value) => value === "DALAT" || value === "TUY_HOA")
            ? "intercity"
            : "local";
      }
    }
    if (resource === "routes" && recordId) {
      const old = (
        await client.query(
          "SELECT code FROM transfer_routes WHERE id=$1 FOR UPDATE",
          [recordId],
        )
      ).rows[0];
      if (
        old &&
        old.code !== values.code &&
        (
          await client.query(
            "SELECT 1 FROM transfer_fares WHERE route=$1 LIMIT 1",
            [old.code],
          )
        ).rowCount
      )
        throw new AppError(
          "Tuyến đã có bảng giá; hãy tạo tuyến mới khi đổi điểm đón trả",
        );
    }
    if (resource === "rooms") {
      const p = await client.query(
        "SELECT type FROM products WHERE id=$1 FOR SHARE",
        [values.product_id],
      );
      if (p.rows[0]?.type !== "hotel")
        throw new AppError("Loại dịch vụ không phù hợp");
    }
    const columns = Object.keys(values);
    const params = columns.map((key) =>
      key !== "amenity_ids" &&
      typeof values[key] === "object" &&
      values[key] !== null
        ? JSON.stringify(values[key])
        : values[key],
    );
    let result;
    if (recordId)
      result = await client.query(
        `UPDATE ${definition.table} SET ${columns.map((key, index) => `${key}=$${index + 1}`).join(",")}${["articles", "information_pages"].includes(definition.table) ? ",updated_at=now()" : ""} WHERE id=$${columns.length + 1}${resource === "requests" ? " AND kind='fast-track'" : ""} RETURNING *`,
        [...params, recordId],
      );
    else
      result = await client.query(
        `INSERT INTO ${definition.table}(id,${columns.join(",")}) VALUES($1,${columns.map((_, index) => `$${index + 2}`).join(",")}) RETURNING *`,
        [randomUUID(), ...params],
      );
    if (!result.rowCount) throw new AppError("Không tìm thấy bản ghi", 404);
    if (resource === "routes" && recordId)
      await client.query(
        `UPDATE products p
         SET title=$2||' · '||fare.vehicle,location=$2,updated_at=now()
         FROM transfer_fares fare
         WHERE fare.route=$1 AND p.id='transfer-'||fare.route||'-'||fare.vehicle AND p.type='transfer'`,
        [values.code, values.title],
      );
    if (resource === "users" && recordId)
      await client.query("DELETE FROM admin_sessions WHERE user_id=$1", [
        recordId,
      ]);
    await client.query("COMMIT");
    const row = result.rows[0];
    delete row.password_hash;
    return row;
  } catch (error) {
    await client.query("ROLLBACK");
    if (
      resource === "amenities" &&
      (error as { code?: string }).code === "23505"
    )
      throw new AppError("Tên tiện nghi đã tồn tại. Hãy chọn tên khác.", 409);
    throw error;
  } finally {
    client.release();
  }
}
export async function removeRecord(
  resource: string,
  id: string,
  actor: AdminUser,
) {
  z.uuid().parse(id);
  const definition = resources[resource];
  if (!definition) throw new AppError("Không tìm thấy module", 404);
  if (resource === "requests" || resource === "inquiries")
    throw new AppError(
      "Yêu cầu dịch vụ phải giữ lịch sử; hãy chuyển trạng thái Đã hủy",
    );
  if (resource === "users") {
    const row = (
      await db.query("SELECT username,role FROM admin_users WHERE id=$1", [id])
    ).rows[0];
    if (!row) throw new AppError("Không tìm thấy tài khoản", 404);
    return saveRecord(
      resource,
      { username: row.username, role: row.role, active: false },
      actor,
      id,
    );
  }
  if (resource === "amenities") {
    try {
      const result = await db.query(
        "DELETE FROM amenities WHERE id=$1 RETURNING id",
        [id],
      );
      if (!result.rowCount) throw new AppError("Không tìm thấy tiện nghi", 404);
      return result.rows[0];
    } catch (e) {
      if ((e as { code?: string }).code === "23503")
        throw new AppError(
          "Tiện nghi đang được sử dụng. Bỏ chọn ở khách sạn và phòng trước khi xóa, hoặc tắt Hiển thị.",
          409,
        );
      throw e;
    }
  }
  const result = await db.query(
    definition.archive
      ? `UPDATE ${definition.table} SET active=false WHERE id=$1 RETURNING id`
      : `DELETE FROM ${definition.table} WHERE id=$1 RETURNING id`,
    [id],
  );
  if (!result.rowCount) throw new AppError("Không tìm thấy bản ghi", 404);
  return result.rows[0];
}
