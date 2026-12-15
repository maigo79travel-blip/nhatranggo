import "server-only";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import {
  formatTelegramBookingMessage,
  maskBotToken,
  telegramMessageParts,
  type TelegramNotificationPayload,
} from "./telegram-format";

export type TelegramSettingsRow = {
  id: string;
  enabled: boolean;
  bot_token: string;
  chat_id: string;
  thread_id: string;
  notify_transfers: boolean;
  notify_tours: boolean;
  notify_other: boolean;
  updated_at: string;
  updated_by: string;
};

export type ResolvedTelegramConfig = {
  enabled: boolean;
  botToken: string;
  chatId: string;
  threadId: string;
  notifyTransfers: boolean;
  notifyTours: boolean;
  notifyOther: boolean;
  envFallbackActive: boolean;
  updatedAt: string;
  updatedBy: string;
};

export async function getTelegramConfig(): Promise<ResolvedTelegramConfig> {
  const result = await db.query<TelegramSettingsRow>(
    "SELECT id,enabled,bot_token,chat_id,thread_id,notify_transfers,notify_tours,notify_other,updated_at::text,updated_by FROM notification_settings WHERE id='telegram'",
  );
  const row = result.rows[0];

  const envToken = (process.env.TELEGRAM_BOT_TOKEN || "").trim();
  const envChat = (process.env.TELEGRAM_CHAT_ID || "").trim();
  const envThread = (process.env.TELEGRAM_THREAD_ID || "").trim();

  const dbToken = (row?.bot_token || "").trim();
  const dbChat = (row?.chat_id || "").trim();
  const dbThread = (row?.thread_id || "").trim();

  // Bootstrap untouched rows and enabled legacy settings that still rely on
  // an environment token. Explicitly clearing a disabled configuration stays cleared.
  const legacy = !row?.updated_by || Boolean(row?.enabled && !dbToken);
  const botToken = dbToken || (legacy ? envToken : "");
  const chatId = dbChat || (legacy ? envChat : "");
  const threadId = dbThread || (legacy ? envThread : "");
  const envFallbackActive = Boolean(
    legacy &&
    ((!dbToken && envToken) ||
      (!dbChat && envChat) ||
      (!dbThread && envThread)),
  );

  return {
    enabled: row
      ? row.enabled ||
        (envFallbackActive && !row.updated_by && Boolean(botToken && chatId))
      : Boolean(envToken && envChat),
    botToken,
    chatId,
    threadId,
    notifyTransfers: row?.notify_transfers ?? true,
    notifyTours: row?.notify_tours ?? true,
    notifyOther: row?.notify_other ?? false,
    envFallbackActive,
    updatedAt: row?.updated_at ?? "",
    updatedBy: row?.updated_by ?? "",
  };
}

export async function getPublicTelegramSettings() {
  const cfg = await getTelegramConfig();
  return {
    enabled: cfg.enabled,
    botTokenMasked: maskBotToken(cfg.botToken),
    hasBotToken: Boolean(cfg.botToken),
    chatId: cfg.chatId,
    threadId: cfg.threadId,
    notifyTransfers: cfg.notifyTransfers,
    notifyTours: cfg.notifyTours,
    notifyOther: cfg.notifyOther,
    envFallbackActive: cfg.envFallbackActive,
    updatedAt: cfg.updatedAt,
    updatedBy: cfg.updatedBy,
  };
}

export async function saveTelegramConfig(input: {
  enabled: boolean;
  botToken?: string;
  clearBotToken?: boolean;
  chatId: string;
  threadId: string;
  notifyTransfers: boolean;
  notifyTours: boolean;
  notifyOther: boolean;
  updatedBy: string;
}) {
  // A null parameter preserves the token already in the row, including when
  // another administrator has just rotated it.
  const tokenChange = input.clearBotToken ? "" : input.botToken?.trim() || null;
  const saved = await db.query(
    `UPDATE notification_settings SET enabled=$1, bot_token=COALESCE($2,NULLIF(bot_token,''),CASE WHEN updated_by='' OR enabled THEN $9 ELSE '' END),
       chat_id=$3, thread_id=$4, notify_transfers=$5, notify_tours=$6,
       notify_other=$7, updated_at=now(), updated_by=$8
     WHERE id='telegram' AND (NOT $1 OR (
       COALESCE($2,NULLIF(bot_token,''),CASE WHEN updated_by='' OR enabled THEN $9 ELSE '' END)<>'' AND $3<>''
     ))`,
    [
      input.enabled,
      tokenChange,
      input.chatId.trim(),
      input.threadId.trim(),
      input.notifyTransfers,
      input.notifyTours,
      input.notifyOther,
      input.updatedBy,
      (process.env.TELEGRAM_BOT_TOKEN || "").trim(),
    ],
  );
  if (!saved.rowCount)
    throw new AppError("Cần Bot Token và Chat ID để bật thông báo Telegram.");
  return getPublicTelegramSettings();
}

export async function sendTelegramMessage(
  text: string,
  override?: { botToken?: string; chatId?: string; threadId?: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const cfg = await getTelegramConfig();
  const botToken = override?.botToken?.trim() || cfg.botToken;
  const chatId = override?.chatId?.trim() || cfg.chatId;
  const threadId =
    override?.threadId !== undefined ? override.threadId.trim() : cfg.threadId;

  return deliverTelegramMessage(text, { botToken, chatId, threadId });
}

async function deliverTelegramMessage(
  text: string,
  {
    botToken,
    chatId,
    threadId,
  }: Pick<ResolvedTelegramConfig, "botToken" | "chatId" | "threadId">,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!botToken || !chatId) {
    return { ok: false, error: "Chưa cấu hình Bot Token hoặc Chat ID." };
  }
  if (!/^\d+:[A-Za-z0-9_-]+$/.test(botToken)) {
    return { ok: false, error: "Bot Token không đúng định dạng." };
  }

  const payload: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
  };
  if (threadId && /^\d+$/.test(threadId)) {
    payload.message_thread_id = Number(threadId);
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(5000),
      },
    );
    const body = (await response.json().catch(() => ({}))) as {
      ok?: boolean;
      description?: string;
    };
    if (!response.ok || !body.ok) {
      return {
        ok: false,
        error:
          body.description || `Telegram API trả về HTTP ${response.status}`,
      };
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Không thể kết nối Telegram API.",
    };
  }
}

export async function notifyNewBooking(payload: TelegramNotificationPayload) {
  try {
    const cfg = await getTelegramConfig();
    if (!cfg.enabled || !cfg.botToken || !cfg.chatId) return;
    if (payload.kind === "transfer" && !cfg.notifyTransfers) return;
    if (payload.kind === "tour" && !cfg.notifyTours) return;
    if (
      (payload.kind === "hotel" || payload.kind === "combo") &&
      !cfg.notifyOther
    )
      return;

    const text = formatTelegramBookingMessage({
      ...payload,
      appUrl: payload.appUrl ?? process.env.APP_URL,
    });
    for (const part of telegramMessageParts(text)) {
      const result = await deliverTelegramMessage(part, cfg);
      if (!result.ok) {
        console.error(
          "Telegram notification failed:",
          payload.requestId,
          result.error,
        );
        break;
      }
    }
  } catch (error) {
    console.error("Telegram notification unexpected error:", error);
  }
}

export async function notifyBookingById(bookingId: string) {
  try {
    const { rows } = await db.query<{
      id: string;
      customer_name: string;
      phone: string;
      departure_date: string;
      return_date: string | null;
      departure_time: string | null;
      return_time: string | null;
      guests: number;
      unit_price: number;
      return_unit_price: number | null;
      flight_number: string | null;
      transfer_quote: {
        basePrice?: number;
        nightSurcharge?: number;
        returnBasePrice?: number | null;
        returnNightSurcharge?: number | null;
        total?: number;
      } | null;
      pickup_address: string | null;
      dropoff_address: string | null;
      bags: number | null;
      distance_km: number | null;
      notes: string;
      created_at: string;
      product_id: string;
      product_type: "transfer" | "tour" | "hotel" | "combo";
      title: string;
      location: string;
      vehicle_seats: number | null;
      route_title: string | null;
      route_category: "airport" | "local" | "intercity" | null;
    }>(
      `SELECT b.id,b.customer_name,b.phone,b.departure_date::text,b.return_date::text,
              b.departure_time::text,b.return_time::text,b.guests,b.unit_price,b.return_unit_price,
              b.flight_number,b.transfer_quote,b.pickup_address,b.dropoff_address,b.bags,b.distance_km,
              b.notes,b.created_at::text,b.product_id,p.type AS product_type,p.title,p.location,
              v.seats AS vehicle_seats,r.title AS route_title,r.category AS route_category
       FROM bookings b
       JOIN products p ON p.id=b.product_id
       LEFT JOIN transfer_vehicle_types v ON p.type='transfer' AND v.code=split_part(p.id,'-',3)
       LEFT JOIN transfer_routes r ON p.type='transfer' AND r.code=split_part(p.id,'-',2)
       WHERE b.id=$1`,
      [bookingId],
    );
    const row = rows[0];
    if (!row) return;
    const isTransfer = row.product_type === "transfer";
    const quote = row.transfer_quote;
    const referencePrice =
      quote?.total ?? row.unit_price + (row.return_unit_price ?? 0);
    const nightSurcharge = quote
      ? (quote.nightSurcharge ?? 0) + (quote.returnNightSurcharge ?? 0)
      : null;

    await notifyNewBooking({
      kind: row.product_type,
      source: "booking",
      requestId: row.id,
      customerName: row.customer_name,
      phone: row.phone,
      serviceTitle:
        isTransfer && row.route_category
          ? {
              airport: "Xe đưa đón sân bay",
              local: "Xe nội tỉnh",
              intercity: "Xe liên tỉnh",
            }[row.route_category]
          : row.title,
      vehicle: row.vehicle_seats ? `Xe ${row.vehicle_seats} chỗ` : null,
      routeLabel: isTransfer ? row.route_title || row.location : null,
      pickupAddress: row.pickup_address,
      dropoffAddress: row.dropoff_address,
      departureDate: row.departure_date,
      departureTime: row.departure_time,
      returnDate: row.return_date,
      returnTime: row.return_time,
      flightNumber: row.flight_number,
      guests: row.guests,
      bags: row.bags,
      distanceKm: row.distance_km,
      referencePrice,
      nightSurcharge,
      notes: row.notes,
      createdAt: row.created_at,
    });
  } catch (error) {
    console.error("Failed to load booking for Telegram notification:", error);
  }
}
