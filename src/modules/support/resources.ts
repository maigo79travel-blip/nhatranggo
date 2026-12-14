import { z } from "zod";
import type { ResourceDefinition } from "../admin/types";
import { title, text, phone, status } from "@/lib/validation";
export const supportResources: Record<string, ResourceDefinition> = {
  inquiries: {
    table: "travel_inquiries",
    label: "Yêu cầu báo giá",
    icon: "contact_support",
    roles: ["booking"],
    columns: ["title", "name", "assignee", "status", "created_at"],
    schema: z
      .object({
        assignee: z.string().trim().max(120),
        status,
        confirmed_total: z.preprocess(
          (v) => (v === "" || v == null ? null : Number(v)),
          z.number().int().min(0).max(2000000000).nullable(),
        ),
        availability_checked: z.boolean(),
        needs_followup: z.boolean(),
        admin_notes: text,
      })
      .refine(
        (v) =>
          !["confirmed", "completed"].includes(v.status) ||
          (v.assignee && v.availability_checked && v.confirmed_total != null),
        "Cần người phụ trách, tổng giá và xác minh nguồn cung trước khi xác nhận.",
      ),
    fields: [
      { name: "assignee", label: "Người phụ trách" },
      {
        name: "confirmed_total",
        label: "Tổng giá đã thỏa thuận (đ)",
        type: "number",
      },
      {
        name: "availability_checked",
        label: "Đã xác minh khả năng cung cấp",
        type: "checkbox",
      },
      {
        name: "needs_followup",
        label: "Đã cần hỏi lại khách để bổ sung thông tin",
        type: "checkbox",
      },
      {
        name: "status",
        label: "Trạng thái",
        type: "select",
        options: [
          { value: "pending", label: "Yêu cầu mới" },
          { value: "contacted", label: "Đã liên hệ" },
          { value: "confirmed", label: "Đã xác nhận" },
          { value: "completed", label: "Hoàn tất" },
          { value: "cancelled", label: "Đã hủy" },
        ],
      },
      { name: "admin_notes", label: "Ghi chú nội bộ", type: "textarea" },
    ],
  },
  requests: {
    table: "service_requests",
    label: "Fast-track",
    icon: "flight_land",
    roles: ["booking"],
    columns: ["name", "airport", "arrival_at", "status"],
    schema: z.object({
      kind: z.literal("fast-track").default("fast-track"),
      name: title,
      phone,
      email: z.email(),
      arrival_at: z.iso.datetime({ offset: true }),
      airport: title,
      nationality: text,
      notes: text,
      status: status.exclude(["contacted"]),
    }),
    fields: [
      { name: "name", label: "Họ tên", required: true },
      { name: "phone", label: "Điện thoại", required: true },
      { name: "email", label: "Email", type: "email", required: true },
      {
        name: "arrival_at",
        label: "Ngày giờ đến",
        type: "datetime-local",
        required: true,
      },
      { name: "airport", label: "Sân bay", required: true },
      { name: "nationality", label: "Quốc tịch" },
      { name: "notes", label: "Ghi chú", type: "textarea" },
      {
        name: "status",
        label: "Trạng thái",
        type: "select",
        options: [
          { value: "pending", label: "Chờ xác nhận" },
          { value: "confirmed", label: "Đã xác nhận" },
          { value: "completed", label: "Hoàn tất" },
          { value: "cancelled", label: "Đã hủy" },
        ],
      },
    ],
  },
  contacts: {
    table: "contacts",
    label: "Liên hệ & Hỗ trợ",
    icon: "support_agent",
    roles: ["booking"],
    columns: ["name", "subject", "email", "status"],
    schema: z.object({
      name: title,
      phone: z.string().max(30).default(""),
      email: z.email(),
      subject: title,
      message: text,
      status: z.enum(["pending", "replied", "closed"]),
      admin_notes: text,
    }),
    fields: [
      { name: "name", label: "Họ tên", required: true },
      { name: "phone", label: "Điện thoại" },
      { name: "email", label: "Email", type: "email", required: true },
      { name: "subject", label: "Chủ đề", required: true },
      { name: "message", label: "Nội dung", type: "textarea" },
      {
        name: "status",
        label: "Trạng thái",
        type: "select",
        options: [
          { value: "pending", label: "Chưa trả lời" },
          { value: "replied", label: "Đã trả lời" },
          { value: "closed", label: "Đã đóng" },
        ],
      },
      { name: "admin_notes", label: "Ghi chú xử lý", type: "textarea" },
    ],
  },
};
