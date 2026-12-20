import { flushNotifications } from "@/modules/notifications/queue";
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== "Bearer " + secret)
    return new Response(null, { status: 401 });
  await flushNotifications(5);
  return new Response(null, { status: 204 });
}
