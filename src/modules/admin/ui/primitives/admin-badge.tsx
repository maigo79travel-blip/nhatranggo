"use client";
import type { ReactNode } from "react";

export function Badge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return (
    <span className={`ad-badge ad-badge-${tone}`}>
      <i />
      {children}
    </span>
  );
}

export function Status({ value }: { value: unknown }) {
  return (
    <Badge
      tone={
        value === "confirmed" || value === "completed"
          ? "green"
          : value === "cancelled"
            ? "red"
            : value === "contacted"
              ? "neutral"
              : "amber"
      }
    >
      {{
        confirmed: "Đã xác nhận",
        completed: "Hoàn tất",
        cancelled: "Đã hủy",
        contacted: "Đã liên hệ",
        pending: "Yêu cầu mới",
      }[String(value)] || String(value)}
    </Badge>
  );
}
