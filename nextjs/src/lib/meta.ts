import type { Metadata } from "next";
import { BRAND, OG_IMAGE, SITE_URL } from "./site";
import { SEO, type SeoEntry } from "./seo-data";
import { OG_CARDS } from "./og-manifest";

// Per-route <title>, description, canonical, robots and Open Graph, following the convention the static mirror
// enforces (repo-root README, "The metadata convention"): <title> == og:title == twitter:title, description ==
// og:description == twitter:description, canonical == og:url, noindex on /404 only. The home page keeps the landing
// card (/SocialPreview.png); every other route has its own card in public/og/ (qa/gen-og.py), or the default page
// card. Values come from src/lib/seo-data.ts (a snapshot of the mirror, regenerate with `python3 qa/gen-seo.py`).
// A route missing from the snapshot (a new CMS entry) derives its tags from the fallback the caller passes, with the
// same section suffix scripts/fix-og-tags.py appends.

const SUFFIX = {
  blog: ` | ${BRAND} ブログ`,
  course: ` | ${BRAND} コース`,
  page: ` | ${BRAND}`,
} as const;

export function seoEntry(path: string): SeoEntry | undefined {
  return SEO[path];
}

/** The link-preview card for a route: its own card from qa/gen-og.py, else the default page card. Home keeps the landing card. */
function ogImage(path: string, alt: string) {
  if (path === "/") return OG_IMAGE;
  const key = path.replace(/^\/|\/$/g, "").replace(/\//g, "-");
  return { url: `${SITE_URL}/og/${OG_CARDS.has(key) ? key : "default"}.jpg`, alt, width: 1200, height: 630, type: "image/jpeg" };
}

export function pageMetadata(
  path: string,
  fallback?: { title: string; description?: string; kind?: keyof typeof SUFFIX },
): Metadata {
  const e = SEO[path];
  let title = e?.title ?? null;
  if (!title && fallback) {
    const sfx = SUFFIX[fallback.kind ?? "page"];
    title = fallback.title.endsWith(sfx) ? fallback.title : fallback.title + sfx;
  }
  title ??= BRAND;
  const description = e?.description ?? fallback?.description ?? undefined;
  const canonical = e?.canonical ?? SITE_URL + (path === "/" ? "/" : path);
  const img = ogImage(path, title);
  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    robots: process.env.SITE_NOINDEX === "1" ? { index: false, follow: false } : (e?.robots ?? "max-image-preview:large"),
    openGraph: { type: "website", title, description, url: canonical, images: [img] },
    twitter: { card: "summary_large_image", title, description, images: [img] },
  };
}
