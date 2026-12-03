import "server-only";
import { cache } from "react";
import { draftMode } from "next/headers";
import { getPublicDb, getUserDb } from "@/lib/db/client";
import { storefrontCache } from "@/lib/cache";
import { getStaffAccess } from "@/lib/auth/session";
import { logError } from "@/lib/monitoring";
import { isSectionType, parseSectionContent, type HomeSection } from "@/lib/cms/sections";

/**
 * Preview mode is ON only when Next.js draft mode is enabled AND the visitor
 * is a staff member allowed to edit content. Drafts are additionally protected
 * by row level security, so they can never leak to the public.
 */
export const isPreview = cache(async (): Promise<boolean> => {
  const draft = await draftMode();
  if (!draft.isEnabled) return false;
  const access = await getStaffAccess();
  return !!access?.permissions.has("content.write");
});

async function contentClient(preview: boolean) {
  return preview ? await getUserDb() : getPublicDb();
}

async function querySections(preview: boolean): Promise<HomeSection[]> {
  const db = await contentClient(preview);
  if (!db) return [];
  let query = db
    .from("cms_sections")
    .select("id, key, type, sort_order, is_visible, content")
    .eq("page", "home")
    .eq("state", preview ? "draft" : "published")
    .order("sort_order");
  if (!preview) query = query.eq("is_visible", true);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? [])
    .filter((row) => row.is_visible && isSectionType(row.type))
    .map(
      (row) =>
        ({
          id: row.id,
          key: row.key,
          type: row.type,
          sortOrder: row.sort_order,
          isVisible: row.is_visible,
          content: parseSectionContent(row.type as never, row.content),
        }) as HomeSection,
    );
}

const loadPublishedSections = storefrontCache("home-sections", () => querySections(false), [] as HomeSection[]);

export const getHomeSections = cache(async (): Promise<HomeSection[]> => {
  // Staff previewing drafts always get live data; visitors get the cached published version.
  if (await isPreview()) {
    try {
      return await querySections(true);
    } catch (error) {
      logError("content.sections", error);
      return [];
    }
  }
  return loadPublishedSections();
});

export type CmsPage = {
  id: string;
  group_id: string;
  kind: "page" | "policy" | "post";
  slug: string;
  title: string;
  excerpt: string | null;
  body_md: string;
  cover_image_url: string | null;
  cover_image_alt: string | null;
  author_name: string | null;
  seo_title: string | null;
  seo_description: string | null;
  requires_owner_review: boolean;
  published_at: string | null;
  updated_at: string;
};

const PAGE_SELECT =
  "id, group_id, kind, slug, title, excerpt, body_md, cover_image_url, cover_image_alt, author_name, seo_title, seo_description, requires_owner_review, published_at, updated_at";

async function queryPage(kind: CmsPage["kind"], slug: string, preview: boolean): Promise<CmsPage | null> {
  const db = await contentClient(preview);
  if (!db) return null;
  const { data, error } = await db
    .from("cms_pages")
    .select(PAGE_SELECT)
    .eq("kind", kind)
    .eq("slug", slug)
    .eq("state", preview ? "draft" : "published")
    .maybeSingle();
  if (error) throw error;
  return (data as CmsPage | null) ?? null;
}

const loadPublishedPage = storefrontCache("cms-page", (kind: CmsPage["kind"], slug: string) => queryPage(kind, slug, false), null as CmsPage | null);

export const getCmsPage = cache(async (kind: CmsPage["kind"], slug: string): Promise<CmsPage | null> => {
  if (await isPreview()) {
    try {
      return await queryPage(kind, slug, true);
    } catch (error) {
      logError("content.page", error, { kind, slug });
      return null;
    }
  }
  return loadPublishedPage(kind, slug);
});

const loadPages = storefrontCache(
  "cms-pages",
  async (kind: CmsPage["kind"]): Promise<CmsPage[]> => {
    const db = getPublicDb();
    if (!db) return [];
    const { data, error } = await db.from("cms_pages").select(PAGE_SELECT).eq("kind", kind).eq("state", "published").order("published_at", { ascending: false });
    if (error) throw error;
    return (data as CmsPage[]) ?? [];
  },
  [] as CmsPage[],
);

export const listCmsPages = cache(async (kind: CmsPage["kind"]): Promise<CmsPage[]> => loadPages(kind));

export type Faq = { id: string; question: string; answer_md: string; category: string; show_on_home: boolean };

const loadFaqs = storefrontCache(
  "faqs",
  async (): Promise<Faq[]> => {
    const db = getPublicDb();
    if (!db) return [];
    const { data, error } = await db.from("faqs").select("id, question, answer_md, category, show_on_home").eq("is_published", true).order("sort_order");
    if (error) throw error;
    return data ?? [];
  },
  [] as Faq[],
);

export const getFaqs = cache(async (): Promise<Faq[]> => loadFaqs());

export type Banner = {
  id: string;
  placement: string;
  title: string;
  body: string | null;
  cta_label: string | null;
  cta_url: string | null;
  image_url: string | null;
  image_alt: string | null;
};

/** Active banners. Scheduling (start/end dates) is enforced by the access rules; cached for up to a minute. */
const loadBanners = storefrontCache(
  "banners",
  async (placement: "announcement" | "home_promo" | "shop_top"): Promise<Banner[]> => {
    const db = getPublicDb();
    if (!db) return [];
    const { data, error } = await db
      .from("banners")
      .select("id, placement, title, body, cta_label, cta_url, image_url, image_alt")
      .eq("placement", placement)
      .order("sort_order");
    if (error) throw error;
    return data ?? [];
  },
  [] as Banner[],
);

export const getBanners = cache(async (placement: "announcement" | "home_promo" | "shop_top"): Promise<Banner[]> => loadBanners(placement));

export type InstagramPost = { id: string; image_url: string; image_alt: string; permalink: string; caption: string | null };

const loadInstagram = storefrontCache(
  "instagram",
  async (): Promise<InstagramPost[]> => {
    const db = getPublicDb();
    if (!db) return [];
    const { data, error } = await db
      .from("instagram_posts")
      .select("id, image_url, image_alt, permalink, caption")
      .eq("is_published", true)
      .order("sort_order")
      .limit(8);
    if (error) throw error;
    return data ?? [];
  },
  [] as InstagramPost[],
);

export const getInstagramPosts = cache(async (): Promise<InstagramPost[]> => loadInstagram());
