import "server-only";
import { cache } from "react";
import { getPublicDb, getServiceDb } from "@/lib/db/client";
import { storefrontCache } from "@/lib/cache";
import { logError } from "@/lib/monitoring";
import {
  defaultSettings,
  parseSetting,
  settingsSchemas,
  type AllSettings,
  type SettingsKey,
  type SettingsValue,
} from "./schema";

export type PublicSettings = Pick<
  AllSettings,
  | "store"
  | "brand"
  | "theme"
  | "seo"
  | "social"
  | "navigation"
  | "footer"
  | "checkout"
  | "tax"
  | "shipping"
  | "maintenance"
  | "reviews"
  | "newsletter"
  | "product_defaults"
>;

function build(rows: { key: string; value: unknown }[] | null): AllSettings {
  const out = defaultSettings() as Record<string, unknown>;
  for (const row of rows ?? []) {
    if (row.key in settingsSchemas) {
      out[row.key] = parseSetting(row.key as SettingsKey, row.value);
    }
  }
  return out as AllSettings;
}

/** Public settings (safe for any page). Falls back to defaults if unavailable. Cached briefly. */
const loadPublicRows = storefrontCache(
  "settings-public",
  async () => {
    const db = getPublicDb();
    if (!db) return null;
    const { data, error } = await db.from("settings").select("key, value").eq("is_public", true);
    if (error) throw error;
    return data;
  },
  null as { key: string; value: unknown }[] | null,
);

export const getPublicSettings = cache(async (): Promise<PublicSettings> => build(await loadPublicRows()));

/**
 * All settings including private ones (server-only trusted code). Never cached:
 * security, payment and checkout rules must apply the moment they change.
 */
async function loadAllRows() {
  const db = getServiceDb();
  if (!db) return null;
  const { data, error } = await db.from("settings").select("key, value");
  if (error) {
    logError("settings.all", error);
    return null;
  }
  return data;
}

export const getAllSettings = cache(async (): Promise<AllSettings> => build(await loadAllRows()));

export async function getSetting<K extends SettingsKey>(key: K): Promise<SettingsValue<K>> {
  const all = await getAllSettings();
  return all[key];
}
