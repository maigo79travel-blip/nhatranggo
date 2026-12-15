import { z } from "zod";
import { AppError } from "@/lib/errors";
import { errorResponse, readJson } from "@/lib/http";
import { rateLimit, sameOrigin } from "@/lib/request-security";
import { adminUser } from "@/modules/admin/auth";
import { escapeTelegramHtml } from "@/modules/notifications/telegram-format";
import {
  getPublicTelegramSettings,
  saveTelegramConfig,
  sendTelegramMessage,
} from "@/modules/notifications/telegram";

const saveSchema = z.object({
  enabled: z.boolean(),
  botToken: z
    .string()
    .trim()
    .max(300)
    .regex(/^\d+:[A-Za-z0-9_-]+$/, "Bot Token không đúng định dạng.")
    .optional(),
  clearBotToken: z.boolean().optional(),
  chatId: z
    .string()
    .trim()
    .max(120)
    .refine(
      (v) => !v || /^(?:-?[1-9]\d*|@[A-Za-z][A-Za-z0-9_]{4,31})$/.test(v),
      "Chat ID phải là ID dạng số hoặc @username của nhóm/kênh.",
    )
    .default(""),
  threadId: z
    .string()
    .trim()
    .max(30)
    .refine(
      (v) => !v || (/^[1-9]\d*$/.test(v) && Number.isSafeInteger(Number(v))),
      "Topic ID phải là số nguyên dương hợp lệ",
    )
    .default(""),
  notifyTransfers: z.boolean(),
  notifyTours: z.boolean(),
  notifyOther: z.boolean(),
});

const testSchema = saveSchema
  .pick({ botToken: true, chatId: true, threadId: true })
  .partial();

async function requireSuperAdmin(request: Request) {
  const user = await adminUser();
  if (!user) throw new AppError("Vui lòng đăng nhập", 401);
  if (user.role !== "super_admin") {
    throw new AppError("Chỉ quản trị cao nhất được cấu hình Telegram.", 403);
  }
  if (request.method !== "GET" && !sameOrigin(request)) {
    throw new AppError("Yêu cầu không hợp lệ.", 403);
  }
  return user;
}

export async function GET(request: Request) {
  try {
    await requireSuperAdmin(request);
    return Response.json(
      { data: await getPublicTelegramSettings() },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireSuperAdmin(request);
    const input = saveSchema.parse(await readJson(request));
    const data = await saveTelegramConfig({
      ...input,
      updatedBy: user.username,
    });
    return Response.json({ data, message: "Đã lưu cấu hình Telegram." });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSuperAdmin(request);
    const input = testSchema.parse(await readJson(request));
    await rateLimit(request, "admin-telegram-test", 5, 60, user.id);
    const result = await sendTelegramMessage(
      `🔔 <b>Tin nhắn kiểm tra NhaTrangGo</b>\nNgười gửi thử: ${escapeTelegramHtml(user.username)}\nKết nối Telegram từ Admin đang hoạt động bình thường.`,
      {
        botToken: input.botToken,
        chatId: input.chatId,
        threadId: input.threadId,
      },
    );
    if (!result.ok) {
      throw new AppError(result.error, 400);
    }
    return Response.json({
      ok: true,
      message: "Đã gửi tin nhắn thử tới Telegram thành công.",
    });
  } catch (error) {
    return errorResponse(error);
  }
}
