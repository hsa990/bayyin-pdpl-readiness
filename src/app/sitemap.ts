import type { MetadataRoute } from "next";
import { LANGS, siteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return LANGS.flatMap((lang) =>
    ["", "/demo", "/methodology"].map((path) => ({ url: `${siteUrl()}/${lang}${path}` })),
  );
}
