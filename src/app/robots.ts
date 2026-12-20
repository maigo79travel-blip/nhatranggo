import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site-origin";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL_ENV === "preview")
    return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/tra-cuu", "/yeu-cau"],
    },
    sitemap: siteOrigin() + "/sitemap.xml",
  };
}
