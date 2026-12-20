import "server-only";
import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { AppError } from "@/lib/errors";

export async function lockSubmission(
  client: PoolClient,
  key: string,
  input: object,
) {
  const digest = createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex");
  await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 1))", [
    key.toLowerCase(),
  ]);
  const {
    rows: [existing],
  } = await client.query(
    "SELECT digest,booking_id FROM booking_submissions WHERE key=$1",
    [key],
  );
  if (existing && existing.digest !== digest)
    throw new AppError(
      "Yêu cầu này đã được ghi nhận với nội dung khác. Vui lòng kiểm tra đơn trước khi đặt lại.",
      409,
    );
  return { digest, id: existing?.booking_id as string | undefined };
}
