import { z } from "zod";
import type { ResourceDefinition } from "../admin/types";
import { title, text, url, money, date } from "@/lib/validation";
export const travelResources: Record<string, ResourceDefinition> = {
  destinations: {
    table: "destinations",
    label: "Địa phương / Điểm đến",
    icon: "location_on",
    roles: ["editor"],
    archive: true,
    columns: ["name", "code", "active"],
    schema: z.object({
      name: title,
      code: z.string().regex(/^[A-Z0-9_]{2,50}$/),
      active: z.boolean(),
    }),
    fields: [
      { name: "name", label: "Tên địa phương / điểm đến", required: true },
      {
        name: "code",
        label: "Mã (chữ in hoa, số, dấu gạch dưới)",
        required: true,
      },
      { name: "active", label: "Hiển thị", type: "checkbox" },
    ],
  },
  routes: {
    table: "transfer_routes",
    label: "Tuyến xe",
    icon: "route",
    roles: ["editor"],
    archive: true,
    columns: ["title", "code", "category", "active"],
    schema: z
      .object({
        title,
        category: z.enum(["airport", "local", "intercity"]).optional(),
        pickup_id: z.uuid(),
        dropoff_id: z.uuid(),
        active: z.boolean(),
      })
      .refine(
        (v) => v.pickup_id !== v.dropoff_id,
        "Điểm đón và trả phải khác nhau",
      ),
    fields: [
      { name: "title", label: "Tên tuyến", required: true },
      {
        name: "category",
        label: "Nhóm tuyến",
        type: "select",
        options: [
          { value: "airport", label: "Đưa đón sân bay" },
          { value: "local", label: "Trong tỉnh / City Tour" },
          { value: "intercity", label: "Liên tỉnh" },
        ],
      },
      {
        name: "pickup_id",
        label: "Điểm đón",
        type: "select",
        resource: "destinations",
        required: true,
      },
      {
        name: "dropoff_id",
        label: "Điểm trả",
        type: "select",
        resource: "destinations",
        required: true,
      },
      { name: "active", label: "Hiển thị", type: "checkbox" },
    ],
  },
  rooms: {
    table: "rooms",
    label: "Loại phòng",
    icon: "bed",
    roles: ["editor"],
    archive: true,
    columns: ["title", "product_id", "price", "capacity", "active"],
    schema: z.object({
      product_id: title,
      title,
      price: money,
      price_verified: z.boolean().default(false),
      capacity: z.coerce.number().int().min(1).max(100),
      image: url,
      description: text,
      supply_verified: z.boolean().default(false),
      active: z.boolean(),
    }),
    fields: [
      {
        name: "product_id",
        label: "Khách sạn",
        type: "select",
        resource: "products",
        required: true,
      },
      { name: "title", label: "Tên loại phòng", required: true },
      {
        name: "price",
        label: "Giá tham khảo / đêm",
        type: "number",
        required: true,
      },
      {
        name: "capacity",
        label: "Số khách tối đa",
        type: "number",
        required: true,
      },
      { name: "price_verified", label: "Giá phòng đã xác minh", type: "checkbox" },
      { name: "image", label: "Ảnh phòng", type: "image" },
      { name: "description", label: "Mô tả", type: "textarea" },
      { name: "supply_verified", label: "Nguồn cung đã xác minh", type: "checkbox" },
      { name: "active", label: "Hiển thị", type: "checkbox" },
    ],
  },
  departures: {
    table: "departures",
    label: "Lịch khởi hành tour",
    icon: "calendar_month",
    roles: ["editor"],
    archive: true,
    columns: ["product_id", "date", "active"],
    schema: z.object({
      product_id: title,
      date,
      notes: text,
      supply_verified: z.boolean().default(false),
      active: z.boolean(),
    }),
    fields: [
      {
        name: "product_id",
        label: "Tour",
        type: "select",
        resource: "products",
        required: true,
      },
      { name: "date", label: "Ngày khởi hành", type: "date", required: true },
      { name: "notes", label: "Lịch trình / ghi chú", type: "textarea" },
      { name: "supply_verified", label: "Nguồn cung đã xác minh", type: "checkbox" },
      { name: "active", label: "Hiển thị", type: "checkbox" },
    ],
  },
};
