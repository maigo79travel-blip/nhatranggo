import { buildInfo } from "@/config/build-info";

export function GET() {
  return Response.json(buildInfo, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
