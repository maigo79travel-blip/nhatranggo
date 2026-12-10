export type TelegramNotificationPayload = {
  kind: "transfer" | "tour" | "hotel" | "combo";
  source: "booking" | "inquiry";
  requestId: string;
  customerName: string;
  phone: string;
  serviceTitle: string;
  vehicle?: string | null;
  routeLabel?: string | null;
  pickupAddress?: string | null;
  dropoffAddress?: string | null;
  departureDate: string;
  departureTime?: string | null;
  returnDate?: string | null;
  returnTime?: string | null;
  distanceKm?: number | null;
  flightNumber?: string | null;
  guests: number;
  bags?: number | null;
  referencePrice?: number | null;
  nightSurcharge?: number | null;
  notes?: string | null;
  createdAt?: Date | string | null;
  appUrl?: string;
};

export function escapeTelegramHtml(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function maskBotToken(token: string) {
  const trimmed = token.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 10) return "***";
  const colonIndex = trimmed.indexOf(":");
  if (colonIndex > 0 && trimmed.length - colonIndex > 8) {
    return `${trimmed.slice(0, colonIndex + 3)}***${trimmed.slice(-4)}`;
  }
  return `${trimmed.slice(0, 4)}***${trimmed.slice(-4)}`;
}

// Lines from the formatter contain complete HTML tags. Telegram counts the
// rendered text after parsing entities, with a limit of 4096 per message.
export function telegramMessageParts(formatted: string): string[] {
  const parts: string[] = [];
  let lines: string[] = [];
  let length = 0;
  for (const line of formatted.split("\n")) {
    const visibleLength = line
      .replace(/<\/?(?:b|code)>/g, "")
      .replace(/&(?:amp|lt|gt);/g, "x").length;
    if (lines.length && length + visibleLength + 1 > 4096) {
      parts.push(lines.join("\n"));
      lines = [];
      length = 0;
    }
    length += visibleLength + (lines.length ? 1 : 0);
    lines.push(line);
  }
  parts.push(lines.join("\n"));
  return parts;
}

function formatVnd(amount: number) {
  return `${new Intl.NumberFormat("vi-VN").format(Math.round(amount))}đ`;
}

function formatVietnamTimestamp(value?: Date | string | null) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(date);
}

export function formatTelegramBookingMessage(
  payload: TelegramNotificationPayload,
) {
  const heading =
    payload.kind === "transfer"
      ? "🚗 YÊU CẦU ĐẶT XE MỚI"
      : payload.kind === "tour"
        ? "🏝 YÊU CẦU ĐẶT TOUR MỚI"
        : payload.kind === "combo"
          ? "🎒 YÊU CẦU ĐẶT COMBO MỚI"
          : "🏨 YÊU CẦU ĐẶT PHÒNG MỚI";

  const lines: string[] = [
    `<b>${heading}</b>`,
    `<b>Mã đơn:</b> <code>${escapeTelegramHtml(payload.requestId)}</code>`,
    `<b>Khách hàng:</b> ${escapeTelegramHtml(payload.customerName)}`,
    `<b>Điện thoại:</b> ${escapeTelegramHtml(payload.phone)}`,
    `<b>Dịch vụ:</b> ${escapeTelegramHtml(payload.serviceTitle)}`,
  ];

  if (payload.vehicle) {
    lines.push(`<b>Loại xe:</b> ${escapeTelegramHtml(payload.vehicle)}`);
  }
  if (payload.kind === "transfer") {
    lines.push(
      `<b>Hình thức:</b> ${payload.returnDate ? "Khứ hồi" : "Một chiều"}`,
    );
  }
  if (payload.routeLabel) {
    lines.push(`<b>Hành trình:</b> ${escapeTelegramHtml(payload.routeLabel)}`);
  }
  if (payload.pickupAddress) {
    lines.push(`<b>Điểm đón:</b> ${escapeTelegramHtml(payload.pickupAddress)}`);
  }
  if (payload.dropoffAddress) {
    lines.push(
      `<b>Điểm trả:</b> ${escapeTelegramHtml(payload.dropoffAddress)}`,
    );
  }

  if (payload.kind === "transfer") {
    const distance =
      payload.distanceKm == null
        ? "Chưa xác định"
        : `${payload.distanceKm.toLocaleString("vi-VN")} km`;
    lines.push(`<b>Quãng đường ước tính (lượt đi):</b> ${distance}`);
  }

  const departTime = payload.departureTime
    ? ` · ${String(payload.departureTime).slice(0, 5)}`
    : "";
  lines.push(
    `<b>Ngày giờ đi:</b> ${escapeTelegramHtml(payload.departureDate)}${escapeTelegramHtml(departTime)}`,
  );

  if (payload.returnDate) {
    const retTime = payload.returnTime
      ? ` · ${String(payload.returnTime).slice(0, 5)}`
      : "";
    const retLabel = payload.kind === "hotel" ? "Trả phòng" : "Chiều về";
    lines.push(
      `<b>${retLabel}:</b> ${escapeTelegramHtml(payload.returnDate)}${escapeTelegramHtml(retTime)}`,
    );
  }

  if (payload.flightNumber) {
    lines.push(
      `<b>Chuyến bay:</b> ${escapeTelegramHtml(payload.flightNumber)}`,
    );
  }

  const partyParts = [`${payload.guests} khách`];
  if (payload.bags != null) {
    partyParts.push(`${payload.bags} kiện hành lý`);
  }
  lines.push(`<b>Số lượng:</b> ${escapeTelegramHtml(partyParts.join(" · "))}`);

  if (payload.referencePrice != null) {
    const nightText =
      payload.nightSurcharge && payload.nightSurcharge > 0
        ? ` (gồm phụ thu đêm ${formatVnd(payload.nightSurcharge)})`
        : "";
    const unit =
      payload.kind === "hotel"
        ? "/phòng/đêm"
        : payload.kind === "transfer"
          ? ""
          : "/người";
    lines.push(
      `<b>Giá tham khảo:</b> ${escapeTelegramHtml(formatVnd(payload.referencePrice) + unit + nightText)}`,
    );
  } else {
    lines.push("<b>Giá tham khảo:</b> Cần nhân viên liên hệ báo giá cuối cùng");
  }

  if (payload.notes?.trim()) {
    lines.push(`<b>Ghi chú:</b> ${escapeTelegramHtml(payload.notes.trim())}`);
  }

  const placedAt = formatVietnamTimestamp(payload.createdAt);
  if (placedAt) {
    lines.push(`<b>Thời điểm đặt:</b> ${escapeTelegramHtml(placedAt)}`);
  }

  if (payload.appUrl) {
    const adminPath =
      payload.source === "inquiry"
        ? "/admin/yeu-cau-bao-gia"
        : "/admin/dat-cho";
    const fullUrl = `${payload.appUrl.replace(/\/$/, "")}${adminPath}`;
    lines.push(`<b>Quản trị:</b> ${escapeTelegramHtml(fullUrl)}`);
  }

  return lines.join("\n");
}
