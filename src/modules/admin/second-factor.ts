import "server-only";
import { TOTP } from "otpauth";
import { z } from "zod";
import { AppError } from "@/lib/errors";
import { db } from "@/lib/db";

const accounts = z.record(z.uuid(), z.string().regex(/^[A-Z2-7]{32}$/));

export async function checkSecondFactor(userId: string, code?: string) {
  const config = process.env.ADMIN_TOTP_SECRETS;
  if (!config) return true;
  let secret: string | undefined;
  try {
    const entries = accounts.parse(JSON.parse(config));
    secret = Object.entries(entries).find(
      ([id]) => id.toLowerCase() === userId,
    )?.[1];
  } catch {
    throw new AppError("Cấu hình xác thực quản trị chưa hợp lệ", 503);
  }
  if (!secret) return true;
  if (!code) return false;
  const timestamp = Date.now();
  const otp = new TOTP({ secret, period: 30, digits: 6 });
  const delta = otp.validate({ token: code, timestamp, window: 1 });
  const invalid = new AppError(
    "Mã xác thực không đúng, đã dùng hoặc hết hạn",
    401,
  );
  if (delta === null) throw invalid;
  const step = Math.floor(timestamp / 30000) + delta;
  const used = await db.query(
    "UPDATE admin_users SET last_totp_step=$2 WHERE id=$1 AND active AND (last_totp_step IS NULL OR last_totp_step<$2)",
    [userId, step],
  );
  if (!used.rowCount) throw invalid;
  return true;
}
