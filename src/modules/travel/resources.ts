import { isPublicImageUrl } from "@/lib/content-attributes";
import { amenityIcons } from "./amenities";
import { z } from "zod";
import type { ResourceDefinition } from "../admin/types";
import { title, text, url, money } from "@/lib/validation";
export const travelResources: Record<string, ResourceDefinition> = {
  amenities: {
    table: "amenities",
    label: "Tiện nghi",
    icon: "check_circle",
    roles: ["editor"],
    columns: ["title", "icon", "position", "active"],
    schema: z.object({
      title: z
        .string()
        .trim()
        .min(1)
        .max(160)
        .regex(/^[^\n\r]+$/),
      icon: z.enum(Object.keys(amenityIcons) as [string, ...string[]]),
      position: z.coerce.number().int().min(0).max(999999),
      active: z.boolean(),
      en: z.string().trim().max(160).default(""),
      zh: z.string().trim().max(160).default(""),
      ko: z.string().trim().max(160).default(""),
      ru: z.string().trim().max(160).default(""),
    }),
    fields: [
      { name: "title", label: "Tên tiện nghi", required: true },
      {
        name: "icon",
        label: "Biểu tượng",
        type: "select",
        options: Object.entries(amenityIcons).map(([value, label]) => ({
          value,
          label,
        })),
      },
      { name: "position", label: "Thứ tự hiển thị", type: "number" },
      { name: "active", label: "Hiển thị", type: "checkbox" },
      { name: "en", label: "Tiếng Anh" },
      { name: "zh", label: "Tiếng Trung" },
      { name: "ko", label: "Tiếng Hàn" },
      { name: "ru", label: "Tiếng Nga" },
    ],
  },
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
    columns: ["title", "product_id", "price", "capacity", "stock", "active"],
    schema: z.object({
      product_id: title,
      title,
      price: money,
      price_verified: z.boolean().default(false),
      capacity: z.coerce.number().int().min(1).max(100),
      stock: z.preprocess(
        (v) => (v === "" ? null : v),
        z.coerce.number().int().min(0).max(10000).nullable().optional(),
      ),
      image: url,
      gallery: z
        .string()
        .max(10000)
        .refine(
          (value) =>
            value
              .split("\n")
              .every((line) => !line.trim() || isPublicImageUrl(line.trim())),
          "Đường dẫn ảnh phòng không hợp lệ",
        )
        .optional(),
      amenity_ids: z.array(z.uuid()).max(500).optional(),
      amenities: z.string().max(5000).optional(),
      stay_rules: z.string().max(5000).optional(),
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
      {
        name: "stock",
        label:
          "Số phòng mở bán mỗi đêm (để trống nếu cần hỏi lại, 0 để đóng bán)",
        type: "number",
      },
      {
        name: "price_verified",
        label: "Giá phòng đã xác minh",
        type: "checkbox",
      },
      { name: "image", label: "Ảnh phòng", type: "image" },
      { name: "gallery", label: "Ảnh bổ sung của phòng", type: "textarea" },
      {
        name: "amenities",
        label: "Tiện nghi bổ sung trong phòng (mỗi dòng một tiện nghi)",
        type: "textarea",
      },
      {
        name: "stay_rules",
        label:
          "Quy định lưu trú (mỗi dòng một quy định, bỏ trống để dùng chính sách khách sạn)",
        type: "textarea",
      },
      { name: "description", label: "Mô tả", type: "textarea" },
      {
        name: "supply_verified",
        label: "Nguồn cung đã xác minh",
        type: "checkbox",
      },
      { name: "active", label: "Hiển thị", type: "checkbox" },
    ],
  },
};
