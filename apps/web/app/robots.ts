import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    ...(process.env.PUBLIC_SITE_URL
      ? { sitemap: new URL("/sitemap.xml", process.env.PUBLIC_SITE_URL).href }
      : {}),
  };
}
